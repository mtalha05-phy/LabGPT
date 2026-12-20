"""AI Experiment Planner module for LabGPT.

Core architectural boundary:
    - This module ONLY interprets the user's learning objective / research question,
      explains conceptual physics, and produces a validated qualitative experiment plan.
    - It NEVER performs numerical simulations, calculates fringe spacing values,
      or fabricates laboratory measurements. All numbers and plots come strictly from
      ``physics_engine.py``.

Security & Fallback:
    - API keys are read exclusively from environment variables or Streamlit secrets.
    - No keys are ever hardcoded or logged.
    - If no API key is configured, an optional SDK is absent, the network fails,
      or an LLM response fails strict schema validation, the module safely falls back
      to a realistic cached Young's double-slit experiment plan in Demo Mode.
"""

from __future__ import annotations

from dataclasses import dataclass
import json
import os
import re
from typing import Any
from urllib import error as urllib_error
from urllib import request as urllib_request

from pydantic import BaseModel, Field, ValidationError, field_validator

# Load .env variables locally if python-dotenv is installed
try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:
    pass

# Curated quick-start prompts displayed in the Streamlit UI
EXAMPLE_PROMPTS: tuple[dict[str, str], ...] = (
    {
        "label": "Slit Separation vs. Fringe Spacing",
        "prompt": (
            "Investigate how changing the slit separation distance affects "
            "interference fringe spacing on a viewing screen in Young's double-slit experiment."
        ),
    },
    {
        "label": "Wavelength (Color) Effect",
        "prompt": (
            "Explore how shifting monochromatic light from violet to red wavelength "
            "changes the spacing and appearance of bright and dark interference fringes."
        ),
    },
    {
        "label": "Screen Distance Scaling",
        "prompt": (
            "Design an experiment to verify the linear relationship between slit-to-screen "
            "distance and fringe separation under the small-angle approximation."
        ),
    },
)

MAX_PROMPT_LENGTH: int = 1500
MIN_PROMPT_LENGTH: int = 8
DEFAULT_OPENAI_MODEL: str = "gpt-4o-mini"
DEFAULT_GEMINI_MODEL: str = "gemini-2.0-flash"
LLM_TIMEOUT_SECONDS: float = 25.0

SYSTEM_INSTRUCTION = """You are LabGPT, a careful physics laboratory design assistant.
Your current MVP scope is Young's Double-Slit Interference (idealized far-field, small-angle model).

STRICT RULES:
1. Interpret the user's physics objective and produce ONLY conceptual experiment guidance.
2. Do NOT perform numerical calculations, compute simulated values, or invent measured data.
3. Return ONLY a valid JSON object matching the exact schema below—no markdown fences or commentary.
4. Write `governing_equation` as a clean LaTeX expression WITHOUT surrounding `$` or `$$` delimiters.
5. Keep all observations qualitative and physically accurate (no fabricated numeric results).

Required JSON schema:
{
  "title": "Concise experiment title (string)",
  "concept": "Clear conceptual explanation of the underlying wave-optics principle (string)",
  "objective": "Specific, testable learning objective tailored to the user's question (string)",
  "apparatus": ["Item 1", "Item 2", ...],
  "variables": {
    "independent": "Primary variable changed in the investigation (string)",
    "dependent": "Observable outcome measured/tracked (string)",
    "controlled": ["Controlled parameter 1", "Controlled parameter 2", ...]
  },
  "governing_equation": "\\\\Delta y = \\\\frac{\\\\lambda L}{d}",
  "procedure": ["Step 1 ...", "Step 2 ...", "Step 3 ...", ...],
  "assumptions": ["Assumption 1", "Assumption 2", ...],
  "expected_observations": ["Qualitative observation 1", "Qualitative observation 2", ...]
}
"""


class ExperimentVariables(BaseModel):
    """Strict schema for independent, dependent, and controlled variables."""

    independent: str = Field(..., min_length=3, max_length=300)
    dependent: str = Field(..., min_length=3, max_length=300)
    controlled: list[str] = Field(..., min_length=1, max_length=10)

    @field_validator("independent", "dependent")
    @classmethod
    def _strip_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Variable description cannot be empty.")
        return cleaned

    @field_validator("controlled")
    @classmethod
    def _clean_controlled(cls, values: list[str]) -> list[str]:
        cleaned = [item.strip() for item in values if isinstance(item, str) and item.strip()]
        if not cleaned:
            raise ValueError("At least one controlled variable must be provided.")
        return cleaned


class ExperimentPlan(BaseModel):
    """Strict, validated schema for every AI-generated or demo experiment plan."""

    title: str = Field(..., min_length=4, max_length=200)
    concept: str = Field(..., min_length=15, max_length=1500)
    objective: str = Field(..., min_length=10, max_length=800)
    apparatus: list[str] = Field(..., min_length=2, max_length=15)
    variables: ExperimentVariables
    governing_equation: str = Field(..., min_length=3, max_length=300)
    procedure: list[str] = Field(..., min_length=3, max_length=15)
    assumptions: list[str] = Field(..., min_length=2, max_length=10)
    expected_observations: list[str] = Field(..., min_length=2, max_length=10)

    @field_validator("title", "concept", "objective")
    @classmethod
    def _strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Text field cannot be empty.")
        return cleaned

    @field_validator("governing_equation")
    @classmethod
    def _sanitize_latex(cls, value: str) -> str:
        """Strip outer math delimiters so Streamlit's st.latex renders reliably."""
        cleaned = value.strip()
        # Remove common enclosing delimiters such as $$, $, \[...\], \(...\)
        if cleaned.startswith("$$") and cleaned.endswith("$$") and len(cleaned) > 4:
            cleaned = cleaned[2:-2].strip()
        elif cleaned.startswith("$") and cleaned.endswith("$") and len(cleaned) > 2:
            cleaned = cleaned[1:-1].strip()
        elif cleaned.startswith(r"\[") and cleaned.endswith(r"\]") and len(cleaned) > 4:
            cleaned = cleaned[2:-2].strip()
        elif cleaned.startswith(r"\(") and cleaned.endswith(r"\)") and len(cleaned) > 4:
            cleaned = cleaned[2:-2].strip()

        if not cleaned:
            raise ValueError("Governing equation cannot be empty.")
        return cleaned

    @field_validator("apparatus", "procedure", "assumptions", "expected_observations")
    @classmethod
    def _clean_string_list(cls, values: list[str]) -> list[str]:
        cleaned = [item.strip() for item in values if isinstance(item, str) and item.strip()]
        if len(cleaned) < 2:
            raise ValueError("List must contain at least two non-empty entries.")
        return cleaned


@dataclass(frozen=True)
class PlannerResponse:
    """Result returned by ``generate_experiment_plan`` including mode metadata."""

    plan: ExperimentPlan
    is_demo_mode: bool
    provider: str  # "openai", "gemini", or "demo"
    notice: str | None
    user_prompt: str


def validate_research_prompt(prompt: str) -> tuple[bool, str]:
    """Validate user prompt before dispatching to the planner.

    Returns:
        Tuple of ``(is_valid, message)``. When ``is_valid`` is False, ``message``
        contains a friendly explanation suitable for ``st.warning``.
    """
    if prompt is None or not isinstance(prompt, str):
        return False, "Please enter a physics research question or learning objective."

    cleaned = prompt.strip()
    if not cleaned:
        return (
            False,
            "Your experiment objective is empty. Enter a question or click one of the "
            "example prompts below to get started.",
        )

    if len(cleaned) < MIN_PROMPT_LENGTH:
        return (
            False,
            "Please provide a slightly more detailed question (for example, which parameter "
            "you want to investigate and what effect you expect to observe).",
        )

    if len(cleaned) > MAX_PROMPT_LENGTH:
        return (
            False,
            f"Please shorten your question to under {MAX_PROMPT_LENGTH} characters so the "
            "planner can process it cleanly.",
        )

    return True, ""


def _read_secret(key_name: str) -> str | None:
    """Safely look up a configuration value from env vars or Streamlit secrets."""
    env_value = os.environ.get(key_name)
    if env_value and env_value.strip():
        return env_value.strip()

    try:
        import streamlit as st

        # Avoid noisy errors when running outside a Streamlit app or without secrets.toml
        secret_value = st.secrets.get(key_name)
        if isinstance(secret_value, str) and secret_value.strip():
            return secret_value.strip()
    except Exception:
        return None

    return None


def _detect_provider() -> tuple[str | None, str | None]:
    """Return ``(provider_name, api_key)`` from env/secrets without exposing keys."""
    override = (_read_secret("LABGPT_LLM_PROVIDER") or "").lower()
    openai_key = _read_secret("OPENAI_API_KEY")
    gemini_key = _read_secret("GEMINI_API_KEY") or _read_secret("GOOGLE_API_KEY")

    if override == "openai":
        return ("openai", openai_key) if openai_key else (None, None)
    if override == "gemini":
        return ("gemini", gemini_key) if gemini_key else (None, None)

    if openai_key:
        return ("openai", openai_key)
    if gemini_key:
        return ("gemini", gemini_key)
    return (None, None)


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    """Extract and parse a JSON object even if wrapped in markdown code fences."""
    text = raw_text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.IGNORECASE)
        text = re.sub(r"\s*```$", "", text)
        text = text.strip()

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}")
        if start == -1 or end == -1 or end <= start:
            raise ValueError("LLM response did not contain a valid JSON object.")
        parsed = json.loads(text[start : end + 1])

    if not isinstance(parsed, dict):
        raise ValueError("Parsed LLM output must be a JSON object.")
    return parsed


def _call_openai(user_prompt: str, api_key: str) -> ExperimentPlan:
    """Request a strictly structured experiment plan from OpenAI."""
    from openai import OpenAI

    model_name = _read_secret("OPENAI_MODEL") or DEFAULT_OPENAI_MODEL
    client = OpenAI(api_key=api_key, timeout=LLM_TIMEOUT_SECONDS)

    completion = client.chat.completions.create(
        model=model_name,
        temperature=0.3,
        response_format={"type": "json_object"},
        messages=[
            {"role": "system", "content": SYSTEM_INSTRUCTION},
            {
                "role": "user",
                "content": (
                    "Design a qualitative Young's double-slit virtual experiment plan "
                    f"for this student objective:\n\n{user_prompt}"
                ),
            },
        ],
    )

    content = completion.choices[0].message.content if completion.choices else None
    if not content:
        raise ValueError("OpenAI returned an empty response.")

    data = _extract_json_object(content)
    return ExperimentPlan.model_validate(data)


def _call_gemini(user_prompt: str, api_key: str) -> ExperimentPlan:
    """Request a strictly structured experiment plan from Gemini via REST API."""
    model_name = _read_secret("GEMINI_MODEL") or DEFAULT_GEMINI_MODEL
    endpoint = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{model_name}:generateContent"
    )

    payload = {
        "system_instruction": {"parts": [{"text": SYSTEM_INSTRUCTION}]},
        "contents": [
            {
                "role": "user",
                "parts": [
                    {
                        "text": (
                            "Design a qualitative Young's double-slit virtual experiment plan "
                            f"for this student objective:\n\n{user_prompt}"
                        )
                    }
                ],
            }
        ],
        "generationConfig": {
            "temperature": 0.3,
            "responseMimeType": "application/json",
        },
    }

    req = urllib_request.Request(
        endpoint,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": api_key,
        },
        method="POST",
    )

    try:
        with urllib_request.urlopen(req, timeout=LLM_TIMEOUT_SECONDS) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib_error.HTTPError as exc:
        raise RuntimeError(f"Gemini API returned HTTP {exc.code}.") from exc
    except urllib_error.URLError as exc:
        raise RuntimeError("Could not reach the Gemini API service.") from exc

    candidates = body.get("candidates") or []
    parts = (
        candidates[0].get("content", {}).get("parts", [])
        if candidates and isinstance(candidates[0], dict)
        else []
    )
    text = parts[0].get("text", "") if parts and isinstance(parts[0], dict) else ""
    if not text:
        raise ValueError("Gemini returned an empty response.")

    data = _extract_json_object(text)
    return ExperimentPlan.model_validate(data)


def _matches_any(text: str, patterns: tuple[str, ...]) -> bool:
    """Return True if any whole-word or phrase regex pattern matches ``text``."""
    return any(re.search(pattern, text) for pattern in patterns)


def _select_demo_plan(user_prompt: str) -> tuple[ExperimentPlan, bool]:
    """Return a realistic cached Young's double-slit plan matched to the prompt topic.

    Returns:
        Tuple of ``(plan, is_topic_redirect)`` where ``is_topic_redirect`` is True if the
        user appears to ask about a topic outside Young's double-slit interference.
    """
    lower = user_prompt.lower()
    slit_patterns = (
        r"\bslit separation\b",
        r"\bslit spacing\b",
        r"\bslit width\b",
        r"\bdistance between (?:the )?slits\b",
        r"\bslit-to-slit\b",
        r"\bdouble[- ]slit\b",
    )
    wavelength_patterns = (
        r"\bwavelengths?\b",
        r"\bcolou?rs?\b",
        r"\bred\b",
        r"\bblue\b",
        r"\bviolet\b",
        r"\bgreen\b",
        r"\byellow\b",
        r"\borange\b",
        r"\bspectrum\b",
        r"\bfrequency\b",
        r"\blambda\b",
    )
    screen_patterns = (
        r"\bscreen distance\b",
        r"\bslit-to-screen\b",
        r"\bscreen position\b",
        r"\bdistance to (?:the )?screen\b",
        r"\bmoving the screen\b",
        r"\bscreen farther\b",
        r"\bscreen closer\b",
    )
    optics_patterns = (
        r"\bslits?\b",
        r"\binterference\b",
        r"\bfringes?\b",
        r"\bdiffraction\b",
        r"\byoung'?s?\b",
        r"\bwaves?\b",
        r"\blight\b",
        r"\boptics?\b",
        r"\bwavelengths?\b",
        r"\blasers?\b",
        r"\bscreen\b",
        r"\bphase\b",
    )

    is_off_topic = not _matches_any(lower, optics_patterns)
    has_wavelength = _matches_any(lower, wavelength_patterns)
    has_screen = _matches_any(lower, screen_patterns)
    has_slit = _matches_any(lower, slit_patterns)

    if has_wavelength:
        plan = ExperimentPlan(
            title="Effect of Light Wavelength on Double-Slit Interference Fringes",
            concept=(
                "When coherent monochromatic light passes through two closely spaced slits, "
                "the emerging waves overlap and interfere constructively where the path difference "
                "is an integer multiple of the wavelength, and destructively where the path "
                "difference is a half-integer multiple. Because the condition for constructive "
                "interference depends directly on wavelength, changing the color of the light "
                "shifts the angular positions of every bright fringe beyond the central maximum."
            ),
            objective=(
                "Determine qualitatively and verify visually in the simulator how varying the "
                "incident wavelength across the visible spectrum alters fringe spacing and "
                "apparent screen color."
            ),
            apparatus=[
                "Tunable monochromatic coherent light source (visible spectrum, 380–750 nm)",
                "Opaque barrier containing two narrow, parallel, identical slits",
                "Flat matte viewing screen aligned parallel to the slit plane",
                "Optical bench or linear rail with calibrated position scale",
                "Digital intensity detector or calibrated photodiode array",
            ],
            variables=ExperimentVariables(
                independent="Incident light wavelength (λ), varied across the visible spectrum",
                dependent="Interference fringe spacing (Δy) and intensity profile position on the screen",
                controlled=[
                    "Center-to-center slit separation (d)",
                    "Slit-to-screen distance (L)",
                    "Slit alignment parallel to the viewing screen",
                    "Coherent monochromatic beam quality (single wavelength at a time)",
                ],
            ),
            governing_equation=r"\Delta y = \frac{\lambda L}{d}",
            procedure=[
                "Set slit separation (d) and screen distance (L) to their default baseline values in the sidebar.",
                "Observe the central bright maximum (m = 0) and adjacent bright fringes at the baseline green wavelength.",
                "Gradually decrease the wavelength toward the violet end of the visible spectrum and inspect the line graph and 2D screen strip.",
                "Record qualitatively how the fringe spacing and number of visible bands respond to shorter wavelengths.",
                "Slowly increase the wavelength toward the red end of the spectrum while holding d and L constant.",
                "Compare the relative fringe density across violet, green, and red settings using the live simulation metrics.",
                "Inspect the governing equation and verify whether the observed trend matches direct proportionality between Δy and λ.",
            ],
            assumptions=[
                "Light source is strictly monochromatic, coherent, and emits plane waves incident normally on the slits.",
                "Slit-to-screen distance is much larger than both slit separation and wavelength (far-field / Fraunhofer regime).",
                "Observation angles remain small so sin(θ) ≈ tan(θ) ≈ y / L holds accurately.",
                "Individual slits are treated as negligibly narrow, omitting the broader single-slit diffraction envelope.",
            ],
            expected_observations=[
                "The central bright fringe remains centered at y = 0 for all wavelengths because the path difference is always zero there.",
                "Shifting toward shorter (violet/blue) wavelengths packs bright and dark fringes closer together across the screen.",
                "Shifting toward longer (orange/red) wavelengths spreads the interference pattern outward, increasing fringe spacing.",
                "The simulated 2D screen strip smoothly changes hue to correspond with the selected visible wavelength while dark fringes stay at zero intensity.",
            ],
        )
    elif has_screen:
        plan = ExperimentPlan(
            title="Scaling of Double-Slit Fringe Spacing with Screen Distance",
            concept=(
                "In Young's double-slit experiment, the two slits create interference maxima at "
                "fixed angles determined by the ratio of wavelength to slit separation. As those "
                "diverging beams travel across a longer distance to the viewing screen, the "
                "transverse separation between adjacent bright bands grows geometrically in "
                "direct proportion to the screen distance."
            ),
            objective=(
                "Investigate how moving the viewing screen closer to or farther from the double "
                "slit changes the spatial spacing of bright interference fringes while keeping "
                "wavelength and slit separation fixed."
            ),
            apparatus=[
                "Monochromatic coherent laser source (fixed visible wavelength)",
                "Double-slit slide mounted in a rigid optical holder",
                "Movable viewing screen mounted on a calibrated optical rail",
                "Meter stick or laser rangefinder to track slit-to-screen distance",
                "Linear light sensor or camera sensor for reading the intensity profile",
            ],
            variables=ExperimentVariables(
                independent="Perpendicular distance from the slits to the viewing screen (L)",
                dependent="Spatial spacing between adjacent bright interference fringes (Δy)",
                controlled=[
                    "Incident light wavelength (λ)",
                    "Center-to-center slit separation (d)",
                    "Orientation of the screen perpendicular to the optical axis",
                    "Uniform background lighting (darkened room in physical setup)",
                ],
            ),
            governing_equation=r"\Delta y = \frac{\lambda L}{d}",
            procedure=[
                "Keep wavelength (λ) and slit separation (d) constant at their default sidebar values.",
                "Move the screen distance slider to the near end of its range and examine the tightly spaced fringe pattern.",
                "Hover over the intensity line graph to inspect the positions of the central peak and neighboring maxima.",
                "Step the screen distance outward in equal increments across the available range.",
                "Observe how the 2D interference strip stretches outward horizontally as L increases.",
                "Use the dynamic comparison readout below the plots to verify the proportional scaling of Δy with L.",
                "Check the small-angle validity notice when testing extreme screen or slit settings.",
            ],
            assumptions=[
                "The viewing screen stays flat and strictly parallel to the plane containing the two slits.",
                "Screen distance remains large compared to the slit separation (L >> d) throughout the sweep.",
                "Paraxial (small-angle) geometry applies across the plotted screen region.",
                "No attenuation or atmospheric scattering reduces contrast at larger screen distances in this normalized model.",
            ],
            expected_observations=[
                "Moving the screen closer compresses bright and dark fringes together so more bands appear on the same screen width.",
                "Moving the screen farther away stretches the pattern linearly, keeping the central peak anchored at the origin.",
                "Normalized peak brightness remains 1.0 across all distances because the simulation plots relative intensity rather than absolute irradiance.",
                "Fringe angular positions remain constant whenever wavelength and slit separation stay unchanged.",
            ],
        )
    elif has_slit or not is_off_topic:
        plan = ExperimentPlan(
            title="Dependence of Interference Fringe Spacing on Slit Separation",
            concept=(
                "Young's double-slit experiment demonstrates the wave nature of light through "
                "superposition. When two coherent waves leave slits separated by a distance d, "
                "the path length difference to a point on a distant screen depends on d. Closer "
                "slits require a larger viewing angle to reach a full-wavelength path difference, "
                "which spreads the bright and dark interference fringes farther apart."
            ),
            objective=(
                "Examine the inverse relationship between center-to-center slit separation (d) "
                "and adjacent bright fringe spacing (Δy) while holding wavelength and screen "
                "distance constant."
            ),
            apparatus=[
                "Monochromatic coherent light source (visible spectrum laser)",
                "Precision double-slit aperture plate with adjustable slit separation",
                "Rigid optical rail for maintaining fixed alignment",
                "Flat viewing screen positioned parallel to the aperture plane",
                "Intensity detector / digital line-scan sensor",
            ],
            variables=ExperimentVariables(
                independent="Center-to-center slit separation distance (d)",
                dependent="Distance between adjacent bright interference fringes (Δy)",
                controlled=[
                    "Incident light wavelength (λ)",
                    "Slit-to-screen distance (L)",
                    "Normal incidence of coherent plane waves on both slits",
                    "Idealized narrow-slit geometry (single-slit envelope neglected)",
                ],
            ),
            governing_equation=r"\Delta y = \frac{\lambda L}{d}",
            procedure=[
                "Confirm wavelength (λ) and screen distance (L) are set to their baseline default values.",
                "Inspect the initial intensity curve and 2D fringe strip to locate the central bright maximum (m = 0).",
                "Gradually increase slit separation (d) using the sidebar slider and observe how the fringes move inward.",
                "Notice the density of bright and dark bands across the fixed viewing screen window.",
                "Now reduce slit separation toward the narrow end of the slider range and observe the widening pattern.",
                "If fringes become very wide or very tight, toggle 'Auto-fit screen width' above the graph to frame multiple bands clearly.",
                "Confirm from the dynamic explanation section that Δy responds inversely to changes in d.",
            ],
            assumptions=[
                "Far-field (Fraunhofer) diffraction condition holds (L >> d and L >> λ).",
                "Small-angle approximation applies (sin θ ≈ tan θ ≈ y / L).",
                "Light is perfectly coherent and monochromatic with uniform amplitude from both slits.",
                "Single-slit diffraction modulation and real-world optical imperfections are excluded.",
            ],
            expected_observations=[
                "Increasing slit separation compresses adjacent bright fringes closer together on the screen.",
                "Decreasing slit separation spreads the interference pattern widely across the screen.",
                "The intensity oscillates smoothly between 0 (destructive interference) and 1 (constructive interference).",
                "The relationship between Δy and d is nonlinear and inverse rather than directly proportional.",
            ],
        )
    else:
        plan = ExperimentPlan(
            title="Young's Double-Slit Interference (MVP Reference Plan)",
            concept=(
                "LabGPT's current MVP focuses on Young's double-slit wave interference. "
                "Coherent monochromatic waves passing through two parallel slits overlap on a "
                "distant screen, producing alternating bright fringes (constructive interference) "
                "and dark fringes (destructive interference) described by a cosine-squared profile."
            ),
            objective=(
                "Explore how wavelength (λ), slit separation (d), and screen distance (L) "
                "jointly govern the spacing and visual pattern of interference fringes in an "
                "idealized far-field optical setup."
            ),
            apparatus=[
                "Monochromatic coherent light source (tunable visible wavelength)",
                "Double-slit aperture barrier with adjustable separation",
                "Optical bench and alignment mounts",
                "Flat viewing screen perpendicular to the beam axis",
                "Normalized optical intensity readout / sensor array",
            ],
            variables=ExperimentVariables(
                independent="Selected optical parameter: wavelength (λ), slit separation (d), or screen distance (L)",
                dependent="Interference fringe spacing (Δy) and normalized intensity profile I(y)/I₀",
                controlled=[
                    "The two optical parameters not currently being swept",
                    "Coherent monochromatic wave source assumptions",
                    "Parallel alignment of slits and viewing screen",
                ],
            ),
            governing_equation=r"\Delta y = \frac{\lambda L}{d}",
            procedure=[
                "Start from the default baseline configuration in the sidebar controls.",
                "Change one parameter at a time—first wavelength, then slit separation, then screen distance.",
                "Observe how both the interactive intensity curve and the wavelength-tinted 2D screen strip update live.",
                "Use the hover tooltips on the plot to inspect normalized intensity and approximate fringe order.",
                "Review the dynamic explanation panel below the simulation to compare each setting with the baseline.",
            ],
            assumptions=[
                "Idealized far-field (Fraunhofer) geometry with L >> d.",
                "Small-angle approximation sin(θ) ≈ tan(θ) ≈ y / L.",
                "Negligible single-slit diffraction envelope and zero measurement noise.",
            ],
            expected_observations=[
                "Longer wavelengths and larger screen distances both widen the bright fringe spacing.",
                "Wider slit separations narrow the spacing between adjacent fringes inversely.",
                "Brightness alternates symmetrically around the central maximum at y = 0.",
            ],
        )

    return plan, is_off_topic


def generate_experiment_plan(user_prompt: str) -> PlannerResponse:
    """Generate a validated experiment plan using an LLM if configured, else Demo Mode.

    This function never raises on API failures, missing keys, or malformed LLM output;
    it safely falls back to a cached Young's double-slit plan with a clear user notice.
    """
    cleaned_prompt = (user_prompt or "").strip()
    provider, api_key = _detect_provider()

    if not provider or not api_key:
        plan, is_off_topic = _select_demo_plan(cleaned_prompt)
        notice = (
            "Demo mode active: no LLM API key was detected in environment variables or "
            "Streamlit secrets, so LabGPT served a curated Young's double-slit experiment "
            "plan. All physics calculations and graphs remain live and exact."
        )
        if is_off_topic:
            notice += (
                " Note: This MVP currently simulates Young's Double-Slit Interference only."
            )
        return PlannerResponse(
            plan=plan,
            is_demo_mode=True,
            provider="demo",
            notice=notice,
            user_prompt=cleaned_prompt,
        )

    try:
        if provider == "openai":
            plan = _call_openai(cleaned_prompt, api_key)
        else:
            plan = _call_gemini(cleaned_prompt, api_key)

        return PlannerResponse(
            plan=plan,
            is_demo_mode=False,
            provider=provider,
            notice=None,
            user_prompt=cleaned_prompt,
        )
    except ValidationError:
        fallback_reason = (
            "The AI response did not pass LabGPT's strict schema check, so a verified "
            "cached Young's double-slit plan is shown instead."
        )
    except ImportError:
        fallback_reason = (
            f"The optional '{provider}' client package is not installed, so Demo Mode "
            "is active with a curated Young's double-slit experiment plan."
        )
    except Exception:
        fallback_reason = (
            f"The live AI planner ({provider}) was temporarily unavailable, so Demo Mode "
            "safely served a curated Young's double-slit experiment plan."
        )

    plan, _ = _select_demo_plan(cleaned_prompt)
    return PlannerResponse(
        plan=plan,
        is_demo_mode=True,
        provider="demo",
        notice=f"Demo mode active: {fallback_reason}",
        user_prompt=cleaned_prompt,
    )
