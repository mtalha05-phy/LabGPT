"""Automated tests for LabGPT's physics engine and AI planner modules."""

from __future__ import annotations

import math
from unittest.mock import patch

import numpy as np
import pytest

from ai_planner import (
    EXAMPLE_PROMPTS,
    ExperimentPlan,
    _extract_json_object,
    generate_experiment_plan,
    validate_research_prompt,
)
from physics_engine import (
    DEFAULT_SCREEN_DISTANCE_M,
    DEFAULT_SLIT_SEPARATION_MM,
    DEFAULT_WAVELENGTH_NM,
    build_dynamic_explanation,
    simulate_double_slit,
    wavelength_to_hex,
    wavelength_to_rgb,
)


# ---------------------------------------------------------------------------
# Physics Engine Tests
# ---------------------------------------------------------------------------
def test_default_simulation_fringe_spacing_and_normalization() -> None:
    res = simulate_double_slit(
        wavelength_nm=DEFAULT_WAVELENGTH_NM,
        slit_separation_mm=DEFAULT_SLIT_SEPARATION_MM,
        screen_distance_m=DEFAULT_SCREEN_DISTANCE_M,
    )
    # Δy = (550e-9 * 1.5) / 0.25e-3 = 3.3e-3 m = 3.3 mm
    assert math.isclose(res.fringe_spacing_mm, 3.3, rel_tol=1e-9)
    assert math.isclose(res.fringe_spacing_m, 3.3e-3, rel_tol=1e-9)
    assert math.isclose(res.wavelength_m, 550e-9, rel_tol=1e-12)
    assert math.isclose(res.slit_separation_m, 0.25e-3, rel_tol=1e-12)

    assert res.screen_position_mm.shape == res.normalized_intensity.shape
    assert np.all(res.normalized_intensity >= 0.0)
    assert np.all(res.normalized_intensity <= 1.0)

    # Central maximum at y = 0 must hit exact normalized intensity 1.0
    center_idx = int(np.argmin(np.abs(res.screen_position_mm)))
    assert math.isclose(float(res.screen_position_mm[center_idx]), 0.0, abs_tol=1e-9)
    assert math.isclose(float(res.normalized_intensity[center_idx]), 1.0, abs_tol=1e-9)


def test_proportionality_laws() -> None:
    base = simulate_double_slit(500, 0.25, 1.5)
    double_lambda = simulate_double_slit(750, 0.25, 1.5)
    double_d = simulate_double_slit(500, 0.50, 1.5)
    double_l = simulate_double_slit(500, 0.25, 3.0)

    assert math.isclose(double_lambda.fringe_spacing_mm / base.fringe_spacing_mm, 1.5, rel_tol=1e-9)
    assert math.isclose(double_d.fringe_spacing_mm / base.fringe_spacing_mm, 0.5, rel_tol=1e-9)
    assert math.isclose(double_l.fringe_spacing_mm / base.fringe_spacing_mm, 2.0, rel_tol=1e-9)


def test_destructive_interference_at_half_fringe_spacing() -> None:
    res = simulate_double_slit(550, 0.25, 1.5, screen_half_width_mm=3.3, num_points=401)
    # y = Δy / 2 = 1.65 mm should have near-zero intensity
    half_idx = int(np.argmin(np.abs(res.screen_position_mm - 1.65)))
    assert res.normalized_intensity[half_idx] < 1e-4


def test_range_and_type_validation() -> None:
    with pytest.raises(ValueError, match="Wavelength"):
        simulate_double_slit(wavelength_nm=300)
    with pytest.raises(ValueError, match="Wavelength"):
        simulate_double_slit(wavelength_nm=900)
    with pytest.raises(ValueError, match="Slit separation"):
        simulate_double_slit(slit_separation_mm=0.01)
    with pytest.raises(ValueError, match="Slit separation"):
        simulate_double_slit(slit_separation_mm=2.0)
    with pytest.raises(ValueError, match="Screen distance"):
        simulate_double_slit(screen_distance_m=0.2)
    with pytest.raises(ValueError, match="finite"):
        simulate_double_slit(screen_distance_m=float("nan"))
    with pytest.raises(ValueError, match="boolean"):
        simulate_double_slit(wavelength_nm=True)  # type: ignore[arg-type]


def test_auto_fit_mode_and_dynamic_explanation() -> None:
    narrow = simulate_double_slit(380, 1.00, 0.5, auto_fit_fringes=True, num_fringes_to_show=8.0)
    assert math.isclose(narrow.visible_fringe_count, 8.0, rel_tol=1e-6)
    assert not narrow.is_aliased

    explanation = build_dynamic_explanation(narrow)
    assert "narrower" in explanation["headline_comparison"]
    assert len(explanation["parameter_drivers"]) == 3


def test_wavelength_color_mapping_bounds() -> None:
    for wl in (380, 440, 490, 550, 590, 650, 750):
        r, g, b = wavelength_to_rgb(wl)
        assert 0 <= r <= 255
        assert 0 <= g <= 255
        assert 0 <= b <= 255
        hex_code = wavelength_to_hex(wl)
        assert hex_code.startswith("#") and len(hex_code) == 7

    # Red end dominates R, blue/violet end has strong B
    assert wavelength_to_rgb(700)[0] > wavelength_to_rgb(700)[2]
    assert wavelength_to_rgb(450)[2] > wavelength_to_rgb(450)[0]


# ---------------------------------------------------------------------------
# AI Planner Tests
# ---------------------------------------------------------------------------
def test_prompt_validation() -> None:
    ok, msg = validate_research_prompt("")
    assert not ok and "empty" in msg.lower()

    ok, _ = validate_research_prompt("   ")
    assert not ok

    ok, _ = validate_research_prompt("hi")
    assert not ok

    ok, _ = validate_research_prompt(EXAMPLE_PROMPTS[0]["prompt"])
    assert ok


def test_demo_fallback_routes_all_example_prompts() -> None:
    expected_keywords = ("slit separation", "wavelength", "screen distance")
    with patch("ai_planner._detect_provider", return_value=(None, None)):
        for example, keyword in zip(EXAMPLE_PROMPTS, expected_keywords):
            resp = generate_experiment_plan(example["prompt"])
            assert resp.is_demo_mode is True
            assert keyword in resp.plan.title.lower()


def test_demo_fallback_when_no_api_key() -> None:
    with patch("ai_planner._detect_provider", return_value=(None, None)):
        resp = generate_experiment_plan("How does wavelength color affect fringe spacing?")

    assert resp.is_demo_mode is True
    assert resp.provider == "demo"
    assert resp.notice is not None and "demo mode" in resp.notice.lower()
    assert isinstance(resp.plan, ExperimentPlan)
    assert "wavelength" in resp.plan.title.lower()
    assert not resp.plan.governing_equation.startswith("$")


def test_fallback_on_provider_error() -> None:
    with (
        patch("ai_planner._detect_provider", return_value=("openai", "fake-test-key")),
        patch("ai_planner._call_openai", side_effect=RuntimeError("network failure")),
    ):
        resp = generate_experiment_plan("Investigate slit separation vs fringe spacing.")

    assert resp.is_demo_mode is True
    assert resp.provider == "demo"
    assert "demo mode" in (resp.notice or "").lower()
    assert isinstance(resp.plan, ExperimentPlan)


def test_schema_sanitizes_latex_delimiters_and_json_fences() -> None:
    fenced = """```json
    {
      "title": "Double-Slit Test Plan",
      "concept": "Coherent light waves interfere constructively and destructively across two slits.",
      "objective": "Observe how slit spacing alters interference fringe separation qualitatively.",
      "apparatus": ["Monochromatic laser", "Double-slit slide", "Viewing screen"],
      "variables": {
        "independent": "Slit separation d",
        "dependent": "Fringe spacing Δy",
        "controlled": ["Wavelength λ", "Screen distance L"]
      },
      "governing_equation": "$$\\\\Delta y = \\\\frac{\\\\lambda L}{d}$$",
      "procedure": [
        "Set wavelength and screen distance to baseline.",
        "Adjust slit separation gradually.",
        "Compare qualitative fringe density across settings."
      ],
      "assumptions": ["Far-field Fraunhofer regime", "Small-angle approximation"],
      "expected_observations": [
        "Wider slits compress bright fringes.",
        "Narrower slits spread fringes farther apart."
      ]
    }
    ```"""
    parsed = _extract_json_object(fenced)
    plan = ExperimentPlan.model_validate(parsed)
    assert plan.governing_equation == r"\Delta y = \frac{\lambda L}{d}"
