"""LabGPT | Virtual Physics Experiment Designer (MVP: Young's Double-Slit Interference).

Architectural principle:
    Strictly separates qualitative AI experiment planning (``ai_planner.py``) from
    deterministic numerical physics computation and visualization (``physics_engine.py``).
    Adjusting any simulation parameter never clears the displayed experiment plan and
    never re-triggers an LLM request.

Run locally:
    streamlit run app.py
"""

from __future__ import annotations

import html
from typing import Any

import numpy as np
import plotly.graph_objects as go
import streamlit as st

from ai_planner import (
    EXAMPLE_PROMPTS,
    ExperimentPlan,
    PlannerResponse,
    generate_experiment_plan,
    validate_research_prompt,
)
from physics_engine import (
    DEFAULT_SCREEN_DISTANCE_M,
    DEFAULT_SCREEN_HALF_WIDTH_MM,
    DEFAULT_SLIT_SEPARATION_MM,
    DEFAULT_WAVELENGTH_NM,
    SCREEN_DISTANCE_MAX_M,
    SCREEN_DISTANCE_MIN_M,
    SLIT_SEPARATION_MAX_MM,
    SLIT_SEPARATION_MIN_MM,
    WAVELENGTH_MAX_NM,
    WAVELENGTH_MIN_NM,
    SimulationResult,
    build_dynamic_explanation,
    simulate_double_slit,
    spectral_band_name,
    wavelength_to_hex,
)

# ---------------------------------------------------------------------------
# Page Configuration
# ---------------------------------------------------------------------------
st.set_page_config(
    page_title="LabGPT | Virtual Physics Experiment Designer",
    page_icon="🔬",
    layout="wide",
    initial_sidebar_state="expanded",
)

# ---------------------------------------------------------------------------
# Scientific Styling
# ---------------------------------------------------------------------------
CUSTOM_CSS = """
<style>
    /* Clean page spacing */
    .block-container {
        padding-top: 1.5rem;
        padding-bottom: 3rem;
        max-width: 1260px;
    }

    /* Hero banner */
    .lab-hero {
        background: linear-gradient(125deg, #0E223D 0%, #153A63 58%, #0F5C9E 100%);
        color: #FFFFFF;
        padding: 1.45rem 1.75rem;
        border-radius: 14px;
        margin-bottom: 1.25rem;
        box-shadow: 0 6px 20px rgba(14, 34, 61, 0.14);
        border: 1px solid rgba(255, 255, 255, 0.1);
    }
    .lab-hero-badge {
        display: inline-block;
        font-size: 0.72rem;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #D9ECFF;
        background: rgba(255, 255, 255, 0.14);
        padding: 0.22rem 0.65rem;
        border-radius: 999px;
        margin-bottom: 0.55rem;
    }
    .lab-hero h1 {
        color: #FFFFFF;
        font-size: 1.95rem;
        font-weight: 700;
        margin: 0 0 0.35rem 0;
        line-height: 1.2;
    }
    .lab-hero p {
        color: #DCE9F7;
        font-size: 0.96rem;
        margin: 0;
        max-width: 820px;
        line-height: 1.45;
    }

    /* Section headers */
    .section-kicker {
        font-size: 0.72rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: #0F5C9E;
        margin: 0.25rem 0 0.1rem 0;
    }
    .section-title {
        font-size: 1.28rem;
        font-weight: 700;
        color: #132238;
        margin: 0 0 0.65rem 0;
    }

    /* Info / experiment plan cards */
    .lab-card {
        background: #FFFFFF;
        border: 1px solid #D9E2EC;
        border-radius: 12px;
        padding: 1.05rem 1.2rem;
        height: 100%;
        box-shadow: 0 1px 4px rgba(19, 34, 56, 0.04);
    }
    .lab-card-label {
        font-size: 0.73rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #0F5C9E;
        margin-bottom: 0.4rem;
    }
    .lab-card-body {
        color: #243B53;
        font-size: 0.94rem;
        line-height: 1.55;
        margin: 0;
    }

    /* Variable badges */
    .var-card {
        background: #FFFFFF;
        border: 1px solid #D9E2EC;
        border-top: 3px solid #0F5C9E;
        border-radius: 10px;
        padding: 0.85rem 1rem;
        height: 100%;
    }
    .var-card.dep {
        border-top-color: #0D9488;
    }
    .var-card.ctrl {
        border-top-color: #64748B;
    }
    .var-card ul {
        margin: 0.35rem 0 0 1.1rem;
        padding: 0;
        color: #243B53;
        font-size: 0.89rem;
        line-height: 1.48;
    }

    /* Equation spotlight styling */
    div[data-testid="stVerticalBlockBorderWrapper"] {
        background: #FFFFFF;
        border-radius: 12px;
    }

    /* Limitations callout */
    .limit-callout {
        background: #FFFBEB;
        border: 1px solid #FCD34D;
        border-left: 4px solid #D97706;
        border-radius: 10px;
        padding: 0.75rem 1rem;
        margin: 0.7rem 0 1rem 0;
        color: #78350F;
        font-size: 0.88rem;
        line-height: 1.45;
    }

    /* Empty state card */
    .empty-plan {
        background: #FFFFFF;
        border: 1.5px dashed #CBD5E1;
        border-radius: 12px;
        padding: 1.4rem 1.6rem;
        text-align: center;
        color: #486581;
    }
    .empty-plan strong {
        color: #132238;
        font-size: 1rem;
    }

    /* Mode pill */
    .mode-pill {
        display: inline-block;
        padding: 0.2rem 0.65rem;
        border-radius: 999px;
        font-size: 0.74rem;
        font-weight: 600;
        letter-spacing: 0.03em;
    }
    .mode-pill.demo {
        background: #E0F2FE;
        color: #0369A1;
        border: 1px solid #BAE6FD;
    }
    .mode-pill.live {
        background: #DCFCE7;
        color: #166534;
        border: 1px solid #BBF7D0;
    }

    /* Custom metric cards */
    .metric-card {
        background: #FFFFFF;
        border: 1px solid #D9E2EC;
        border-radius: 12px;
        padding: 0.85rem 1rem;
        box-shadow: 0 1px 4px rgba(19, 34, 56, 0.04);
    }
    .metric-label {
        font-size: 0.74rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #52606D;
        margin-bottom: 0.25rem;
    }
    .metric-value {
        font-size: 1.45rem;
        font-weight: 700;
        color: #102A43;
        line-height: 1.2;
    }
    .metric-sub {
        font-size: 0.78rem;
        color: #627D98;
        margin-top: 0.22rem;
    }

    /* Sidebar color swatch */
    .wl-swatch {
        display: flex;
        align-items: center;
        gap: 0.55rem;
        background: #FFFFFF;
        border: 1px solid #D9E2EC;
        border-radius: 8px;
        padding: 0.45rem 0.7rem;
        margin: -0.35rem 0 0.85rem 0;
        font-size: 0.82rem;
        color: #243B53;
    }
    .wl-dot {
        width: 14px;
        height: 14px;
        border-radius: 50%;
        border: 1px solid rgba(0, 0, 0, 0.18);
        flex-shrink: 0;
    }

    /* Subtle divider */
    hr.lab-divider {
        border: none;
        border-top: 1px solid #DCE5EF;
        margin: 1.4rem 0 1.15rem 0;
    }

    /* Sidebar overview card */
    .sidebar-note {
        background: #FFFFFF;
        border: 1px solid #D9E2EC;
        border-radius: 10px;
        padding: 0.75rem 0.85rem;
        font-size: 0.81rem;
        line-height: 1.45;
        color: #334E68;
    }
</style>
"""

st.markdown(CUSTOM_CSS, unsafe_allow_html=True)

# ---------------------------------------------------------------------------
# Session State Initialization & Callbacks
# ---------------------------------------------------------------------------
def _init_session_state() -> None:
    """Initialize all Streamlit session state keys once per user session."""
    defaults: dict[str, Any] = {
        "prompt_input": "",
        "planner_response": None,
        "input_warning": None,
        "wavelength_nm": int(DEFAULT_WAVELENGTH_NM),
        "slit_separation_mm": float(DEFAULT_SLIT_SEPARATION_MM),
        "screen_distance_m": float(DEFAULT_SCREEN_DISTANCE_M),
        "auto_fit_screen": False,
    }
    for key, value in defaults.items():
        if key not in st.session_state:
            st.session_state[key] = value


def _apply_example_prompt(prompt_text: str) -> None:
    """Populate the input box from a quick-start example button."""
    st.session_state["prompt_input"] = prompt_text
    st.session_state["input_warning"] = None


def _reset_parameters() -> None:
    """Restore all sidebar physics sliders to their safe default baseline."""
    st.session_state["wavelength_nm"] = int(DEFAULT_WAVELENGTH_NM)
    st.session_state["slit_separation_mm"] = float(DEFAULT_SLIT_SEPARATION_MM)
    st.session_state["screen_distance_m"] = float(DEFAULT_SCREEN_DISTANCE_M)
    st.session_state["auto_fit_screen"] = False


def _clear_plan() -> None:
    """Clear the displayed experiment plan without touching simulation controls."""
    st.session_state["planner_response"] = None
    st.session_state["input_warning"] = None


# ---------------------------------------------------------------------------
# Visual & Formatting Helpers
# ---------------------------------------------------------------------------
def _escape(text: str) -> str:
    """Escape dynamic text before embedding in HTML cards."""
    return html.escape(str(text))


def _high_contrast_line_color(rgb: tuple[int, int, int]) -> str:
    """Darken bright yellow/green hues slightly so plotted curves stay crisp on white."""
    r, g, b = rgb
    luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
    if luminance > 0.62:
        scale = 0.68
        r, g, b = int(r * scale), int(g * scale), int(b * scale)
    return f"#{r:02X}{g:02X}{b:02X}"


def _build_intensity_figure(result: SimulationResult) -> go.Figure:
    """Create the interactive Plotly intensity-versus-position line graph."""
    x_mm = result.screen_position_mm
    y_norm = result.normalized_intensity
    fringe_order = x_mm / result.fringe_spacing_mm
    line_color = _high_contrast_line_color(result.color_rgb)

    r_l, g_l, b_l = tuple(int(line_color[i : i + 2], 16) for i in (1, 3, 5))
    fill_color = f"rgba({r_l}, {g_l}, {b_l}, 0.16)"

    custom_data = np.stack([fringe_order], axis=-1)

    fig = go.Figure()
    fig.add_trace(
        go.Scatter(
            x=x_mm,
            y=y_norm,
            mode="lines",
            name="Normalized Intensity",
            line={"color": line_color, "width": 2.4},
            fill="tozeroy",
            fillcolor=fill_color,
            customdata=custom_data,
            hovertemplate=(
                "<b>Position:</b> %{x:.2f} mm<br>"
                "<b>Intensity I/I₀:</b> %{y:.3f}<br>"
                "<b>Fringe Order (m):</b> %{customdata[0]:+.2f}"
                "<extra></extra>"
            ),
        )
    )

    # Mark one fringe spacing Δy between m = 0 and m = 1 when it fits cleanly inside view
    if result.fringe_spacing_mm <= result.screen_half_width_mm * 0.92:
        fig.add_vline(
            x=0.0,
            line_width=1,
            line_dash="dot",
            line_color="#64748B",
            opacity=0.65,
        )
        fig.add_vline(
            x=result.fringe_spacing_mm,
            line_width=1,
            line_dash="dot",
            line_color="#64748B",
            opacity=0.65,
        )
        fig.add_annotation(
            x=0.0,
            y=1.06,
            ax=result.fringe_spacing_mm,
            ay=1.06,
            xref="x",
            yref="y",
            axref="x",
            ayref="y",
            showarrow=True,
            arrowhead=2,
            arrowsize=0.9,
            arrowwidth=1.4,
            arrowcolor="#1E3A5F",
            startarrowhead=2,
            startarrowsize=0.9,
            startstandoff=0,
        )
        fig.add_annotation(
            x=result.fringe_spacing_mm / 2.0,
            y=1.135,
            text=f"Δy = {result.fringe_spacing_mm:.2f} mm",
            showarrow=False,
            font={"size": 11, "color": "#1E3A5F"},
            bgcolor="rgba(255,255,255,0.88)",
            borderpad=2,
        )

    fig.update_layout(
        title={
            "text": "Normalized Interference Intensity vs. Screen Position",
            "x": 0.01,
            "xanchor": "left",
            "font": {"size": 15, "color": "#132238"},
        },
        xaxis={
            "title": "Screen Position y (mm)",
            "range": [-result.screen_half_width_mm, result.screen_half_width_mm],
            "showgrid": True,
            "gridcolor": "#E6ECF2",
            "zeroline": True,
            "zerolinecolor": "#CBD5E1",
        },
        yaxis={
            "title": "Normalized Intensity (I / I₀)",
            "range": [-0.03, 1.22],
            "tickvals": [0.0, 0.25, 0.5, 0.75, 1.0],
            "showgrid": True,
            "gridcolor": "#E6ECF2",
        },
        hovermode="x unified",
        plot_bgcolor="#FFFFFF",
        paper_bgcolor="#FFFFFF",
        margin={"l": 56, "r": 24, "t": 46, "b": 46},
        height=355,
        showlegend=False,
    )
    return fig


def _build_fringe_strip_figure(result: SimulationResult) -> go.Figure:
    """Create the simulated 2D wavelength-tinted interference pattern strip."""
    x_mm = result.screen_position_mm
    row = result.normalized_intensity

    # Replicate the 1D intensity profile vertically to form a realistic screen band
    strip_rows = 24
    z_matrix = np.tile(row, (strip_rows, 1))
    y_coords = np.linspace(-1.0, 1.0, strip_rows)

    r, g, b = result.color_rgb
    mid_hex = f"#{int(r * 0.45):02X}{int(g * 0.45):02X}{int(b * 0.45):02X}"
    colorscale = [
        [0.0, "#05070B"],
        [0.45, mid_hex],
        [1.0, result.color_hex],
    ]

    fringe_labels = np.where(
        row >= 0.8,
        "Bright fringe",
        np.where(row <= 0.15, "Dark fringe", "Intermediate"),
    )
    custom_labels = np.tile(fringe_labels, (strip_rows, 1))

    fig = go.Figure(
        data=go.Heatmap(
            x=x_mm,
            y=y_coords,
            z=z_matrix,
            zmin=0.0,
            zmax=1.0,
            colorscale=colorscale,
            showscale=False,
            customdata=custom_labels,
            hovertemplate=(
                "<b>Position:</b> %{x:.2f} mm<br>"
                "<b>Normalized Brightness:</b> %{z:.3f}<br>"
                "<b>Region:</b> %{customdata}"
                "<extra></extra>"
            ),
        )
    )

    fig.update_layout(
        title={
            "text": (
                f"Simulated 2D Screen Fringe Pattern "
                f"({result.wavelength_nm:.0f} nm · {result.spectral_band})"
            ),
            "x": 0.01,
            "xanchor": "left",
            "font": {"size": 15, "color": "#132238"},
        },
        xaxis={
            "title": "Screen Position y (mm)",
            "range": [-result.screen_half_width_mm, result.screen_half_width_mm],
            "showgrid": False,
        },
        yaxis={
            "showticklabels": False,
            "showgrid": False,
            "zeroline": False,
            "fixedrange": True,
        },
        plot_bgcolor="#05070B",
        paper_bgcolor="#FFFFFF",
        margin={"l": 56, "r": 24, "t": 44, "b": 46},
        height=185,
    )
    return fig


def _render_metric_card(label: str, value: str, subtitle: str) -> None:
    """Render a clean styled KPI card for simulation outputs."""
    st.markdown(
        f"""
        <div class="metric-card">
            <div class="metric-label">{_escape(label)}</div>
            <div class="metric-value">{_escape(value)}</div>
            <div class="metric-sub">{_escape(subtitle)}</div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def _render_experiment_plan(response: PlannerResponse) -> None:
    """Display every field of a validated ExperimentPlan cleanly (never raw JSON)."""
    plan: ExperimentPlan = response.plan

    badge_class = "demo" if response.is_demo_mode else "live"
    badge_text = (
        "Demo Mode · Cached Reference Plan"
        if response.is_demo_mode
        else f"Live AI · {response.provider.capitalize()}"
    )

    header_col, action_col = st.columns([5, 1])
    with header_col:
        st.markdown(
            f'<span class="mode-pill {badge_class}">{_escape(badge_text)}</span>',
            unsafe_allow_html=True,
        )
        st.markdown(f"#### {plan.title}")
    with action_col:
        st.button("Clear Plan", on_click=_clear_plan, use_container_width=True)

    if response.notice:
        st.info(response.notice, icon="ℹ️")

    # Prominent idealized model disclaimer required in the plan display
    st.markdown(
        """
        <div class="limit-callout">
            <strong>Simulation Scope &amp; Limitations Notice:</strong>
            All outputs in LabGPT represent an <strong>idealized far-field (Fraunhofer),
            small-angle simulation</strong> of Young's double-slit interference and are
            <strong>not a physical laboratory measurement</strong>. Single-slit diffraction
            envelopes, finite slit widths, imperfect coherence, and experimental noise are excluded.
        </div>
        """,
        unsafe_allow_html=True,
    )

    # Concept & Objective cards
    col_concept, col_obj = st.columns(2, gap="medium")
    with col_concept:
        st.markdown(
            f"""
            <div class="lab-card">
                <div class="lab-card-label">Core Physics Concept</div>
                <p class="lab-card-body">{_escape(plan.concept)}</p>
            </div>
            """,
            unsafe_allow_html=True,
        )
    with col_obj:
        st.markdown(
            f"""
            <div class="lab-card">
                <div class="lab-card-label">Learning Objective</div>
                <p class="lab-card-body">{_escape(plan.objective)}</p>
            </div>
            """,
            unsafe_allow_html=True,
        )

    # Governing Equation (LaTeX rendered cleanly inside a bordered container)
    with st.container(border=True):
        st.markdown(
            '<div class="lab-card-label" style="margin-bottom:0.1rem;">Governing Equation</div>',
            unsafe_allow_html=True,
        )
        st.latex(plan.governing_equation)

    # Variables across 3 structured cards
    st.markdown(
        '<div class="lab-card-label" style="margin:0.4rem 0 0.45rem 0;">Experimental Variables</div>',
        unsafe_allow_html=True,
    )
    v_col1, v_col2, v_col3 = st.columns(3, gap="medium")
    with v_col1:
        st.markdown(
            f"""
            <div class="var-card">
                <div class="lab-card-label">Independent Variable</div>
                <p class="lab-card-body">{_escape(plan.variables.independent)}</p>
            </div>
            """,
            unsafe_allow_html=True,
        )
    with v_col2:
        st.markdown(
            f"""
            <div class="var-card dep">
                <div class="lab-card-label" style="color:#0D9488;">Dependent Variable</div>
                <p class="lab-card-body">{_escape(plan.variables.dependent)}</p>
            </div>
            """,
            unsafe_allow_html=True,
        )
    with v_col3:
        controlled_items = "".join(
            f"<li>{_escape(item)}</li>" for item in plan.variables.controlled
        )
        st.markdown(
            f"""
            <div class="var-card ctrl">
                <div class="lab-card-label" style="color:#475569;">Controlled Variables</div>
                <ul>{controlled_items}</ul>
            </div>
            """,
            unsafe_allow_html=True,
        )

    st.write("")

    # Apparatus, Procedure, Assumptions, Expected Observations in clean expanders
    with st.expander("Step-by-Step Procedure", expanded=True):
        for idx, step in enumerate(plan.procedure, start=1):
            st.markdown(f"**{idx}.** {step}")

    exp_col1, exp_col2 = st.columns(2, gap="medium")
    with exp_col1:
        with st.expander("Apparatus List", expanded=True):
            for item in plan.apparatus:
                st.markdown(f"- {item}")
        with st.expander("Model Assumptions", expanded=False):
            for item in plan.assumptions:
                st.markdown(f"- {item}")
    with exp_col2:
        with st.expander("Expected Observations (Qualitative)", expanded=True):
            for item in plan.expected_observations:
                st.markdown(f"- {item}")
        with st.expander("Submitted Research Question", expanded=False):
            st.write(response.user_prompt)


# ---------------------------------------------------------------------------
# App Entry Point
# ---------------------------------------------------------------------------
_init_session_state()

# Sidebar: Simulation Parameter Controls & Overview
with st.sidebar:
    st.markdown("### 🔬 LabGPT Controls")
    st.caption("Adjust physical parameters below. The AI plan stays intact while graphs update live.")

    wl_nm = st.slider(
        "Wavelength (λ)",
        min_value=int(WAVELENGTH_MIN_NM),
        max_value=int(WAVELENGTH_MAX_NM),
        step=1,
        format="%d nm",
        key="wavelength_nm",
        help="Visible monochromatic wavelength from 380 nm (violet) to 750 nm (red). Converted internally to meters.",
    )
    wl_hex = wavelength_to_hex(wl_nm)
    wl_band = spectral_band_name(wl_nm)
    st.markdown(
        f"""
        <div class="wl-swatch">
            <span class="wl-dot" style="background:{wl_hex};"></span>
            <span><strong>{wl_band}</strong> · {wl_nm * 1e-9:.2e} m</span>
        </div>
        """,
        unsafe_allow_html=True,
    )

    d_mm = st.slider(
        "Slit Separation (d)",
        min_value=float(SLIT_SEPARATION_MIN_MM),
        max_value=float(SLIT_SEPARATION_MAX_MM),
        step=0.01,
        format="%.2f mm",
        key="slit_separation_mm",
        help="Center-to-center distance between the two slits (0.05 mm to 1.00 mm). Converted internally to meters.",
    )
    st.caption(f"SI value: `{d_mm * 1e-3:.2e} m`")

    screen_l_m = st.slider(
        "Screen Distance (L)",
        min_value=float(SCREEN_DISTANCE_MIN_M),
        max_value=float(SCREEN_DISTANCE_MAX_M),
        step=0.1,
        format="%.1f m",
        key="screen_distance_m",
        help="Perpendicular distance from the slits to the viewing screen (0.5 m to 5.0 m).",
    )
    st.caption(f"SI value: `{screen_l_m:.2f} m`")

    st.write("")
    st.button(
        "Reset to Default",
        on_click=_reset_parameters,
        use_container_width=True,
        help="Restore wavelength to 550 nm, slit separation to 0.25 mm, and screen distance to 1.5 m.",
    )

    st.markdown('<hr class="lab-divider">', unsafe_allow_html=True)
    st.markdown(
        """
        <div class="sidebar-note">
            <strong>About LabGPT (MVP)</strong><br>
            Designed for <em>Young's Double-Slit Interference</em>. The AI module interprets
            your question into a structured qualitative plan, while Python deterministically
            executes every equation and interactive graph.<br><br>
            <strong>Limitations:</strong> Results reflect an idealized far-field,
            small-angle model—not physical lab measurements.
        </div>
        """,
        unsafe_allow_html=True,
    )

# Main Hero Banner
st.markdown(
    """
    <div class="lab-hero">
        <span class="lab-hero-badge">MVP Experiment · Young's Double-Slit Interference</span>
        <h1>LabGPT | Virtual Physics Experiment Designer</h1>
        <p>
            Turn a physics research question into a structured experiment plan powered by AI
            guidance—strictly paired with a verified, deterministic Python wave-optics simulator.
        </p>
    </div>
    """,
    unsafe_allow_html=True,
)

# ---------------------------------------------------------------------------
# Section 1: Experiment Input Interface
# ---------------------------------------------------------------------------
st.markdown('<div class="section-kicker">Step 1</div>', unsafe_allow_html=True)
st.markdown('<div class="section-title">Experiment Objective Input</div>', unsafe_allow_html=True)

st.text_area(
    "Enter your physics research question or learning objective",
    placeholder=(
        "Example: How does increasing the slit separation affect the spacing of bright "
        "and dark interference fringes on the screen?"
    ),
    height=98,
    key="prompt_input",
)

st.caption("Quick-start example prompts:")
ex_cols = st.columns(len(EXAMPLE_PROMPTS), gap="small")
for col, example in zip(ex_cols, EXAMPLE_PROMPTS):
    with col:
        st.button(
            example["label"],
            on_click=_apply_example_prompt,
            args=(example["prompt"],),
            use_container_width=True,
        )

btn_col, spacer_col = st.columns([1.4, 3.6])
with btn_col:
    generate_clicked = st.button(
        "Generate Experiment Plan",
        type="primary",
        use_container_width=True,
    )

if generate_clicked:
    raw_prompt = st.session_state.get("prompt_input", "")
    is_valid, validation_msg = validate_research_prompt(raw_prompt)
    if not is_valid:
        st.session_state["input_warning"] = validation_msg
    else:
        st.session_state["input_warning"] = None
        try:
            with st.spinner("Generating structured experiment plan and validating schema..."):
                response = generate_experiment_plan(raw_prompt)
            st.session_state["planner_response"] = response
        except Exception:
            st.error(
                "An unexpected error occurred while generating the experiment plan. "
                "You can still freely explore the interactive physics simulation below."
            )

if st.session_state.get("input_warning"):
    st.warning(st.session_state["input_warning"], icon="⚠️")

st.markdown('<hr class="lab-divider">', unsafe_allow_html=True)

# ---------------------------------------------------------------------------
# Section 2: AI-Generated Experiment Plan Display
# ---------------------------------------------------------------------------
st.markdown('<div class="section-kicker">Step 2</div>', unsafe_allow_html=True)
st.markdown('<div class="section-title">AI-Generated Experiment Plan</div>', unsafe_allow_html=True)

active_response: PlannerResponse | None = st.session_state.get("planner_response")
if active_response is None:
    st.markdown(
        """
        <div class="empty-plan">
            <strong>No experiment plan generated yet</strong><br>
            Type a research question above (or pick one of the quick-start prompts) and click
            <em>Generate Experiment Plan</em>. You can also experiment with the live double-slit
            simulator directly below at any time.
        </div>
        """,
        unsafe_allow_html=True,
    )
else:
    try:
        _render_experiment_plan(active_response)
    except Exception:
        st.error(
            "Could not render the stored experiment plan safely. Click 'Clear Plan' or "
            "generate a new plan. The physics simulator below remains fully interactive."
        )

st.markdown('<hr class="lab-divider">', unsafe_allow_html=True)

# ---------------------------------------------------------------------------
# Section 3: Interactive Physics Simulation Results (Deterministic Python)
# ---------------------------------------------------------------------------
sim_header_col, sim_toggle_col = st.columns([3.5, 1.5])
with sim_header_col:
    st.markdown('<div class="section-kicker">Step 3 · Deterministic Python Engine</div>', unsafe_allow_html=True)
    st.markdown('<div class="section-title">Interactive Simulation Results</div>', unsafe_allow_html=True)
with sim_toggle_col:
    st.write("")
    auto_fit = st.checkbox(
        "Auto-fit screen width (~8 fringes)",
        key="auto_fit_screen",
        help=(
            f"Unchecked uses a fixed ±{DEFAULT_SCREEN_HALF_WIDTH_MM:.0f} mm screen so you can "
            "watch fringes compress or spread directly. Check this to zoom cleanly into extreme settings."
        ),
    )

try:
    sim_result: SimulationResult = simulate_double_slit(
        wavelength_nm=wl_nm,
        slit_separation_mm=d_mm,
        screen_distance_m=screen_l_m,
        screen_half_width_mm=DEFAULT_SCREEN_HALF_WIDTH_MM,
        auto_fit_fringes=auto_fit,
        num_fringes_to_show=8.0,
    )

    # Key Metric Cards
    m_col1, m_col2, m_col3, m_col4 = st.columns(4, gap="medium")
    with m_col1:
        _render_metric_card(
            "Fringe Spacing (Δy)",
            f"{sim_result.fringe_spacing_mm:.2f} mm",
            f"SI: {sim_result.fringe_spacing_m:.2e} m · θ₁ ≈ {sim_result.first_order_angle_mrad:.2f} mrad",
        )
    with m_col2:
        _render_metric_card(
            "Wavelength (λ)",
            f"{sim_result.wavelength_nm:.0f} nm",
            f"{sim_result.spectral_band} · {sim_result.wavelength_m:.2e} m",
        )
    with m_col3:
        _render_metric_card(
            "Slit Separation (d)",
            f"{sim_result.slit_separation_mm:.2f} mm",
            f"SI: {sim_result.slit_separation_m:.2e} m",
        )
    with m_col4:
        _render_metric_card(
            "Screen Distance (L)",
            f"{sim_result.screen_distance_m:.1f} m",
            f"Window: ±{sim_result.screen_half_width_mm:.1f} mm ({sim_result.visible_fringe_count:.1f} fringes)",
        )

    st.write("")

    # Interactive Plotly Visuals
    intensity_fig = _build_intensity_figure(sim_result)
    st.plotly_chart(intensity_fig, width="stretch", config={"displayModeBar": True})

    strip_fig = _build_fringe_strip_figure(sim_result)
    st.plotly_chart(strip_fig, width="stretch", config={"displayModeBar": False})

    # Dynamic Explanation & Governing Equations
    explanation = build_dynamic_explanation(sim_result)

    exp_left, exp_right = st.columns([1.45, 1.0], gap="large")
    with exp_left:
        st.markdown("#### Live Parameter Interpretation")
        st.markdown(explanation["headline_comparison"])
        for driver_line in explanation["parameter_drivers"]:
            st.markdown(f"- {driver_line}")
        for note in explanation["regime_notes"]:
            st.warning(note, icon="⚠️")

    with exp_right:
        st.markdown("#### Governing Equations")
        with st.container(border=True):
            st.caption("Normalized far-field intensity distribution:")
            st.latex(sim_result.model_info["intensity_formula"])
            st.caption("Small-angle fringe spacing approximation:")
            st.latex(sim_result.model_info["fringe_spacing_formula"])

    # Transparent Unit & Model Metadata Expander
    with st.expander("Verified SI Unit Conversions & Simulation Metadata", expanded=False):
        meta = sim_result.to_metadata_dict()
        meta_c1, meta_c2 = st.columns(2)
        with meta_c1:
            st.markdown("**SI Input Conversions**")
            st.markdown(f"- Wavelength: `{meta['wavelength_nm']:.0f} nm` → `{meta['wavelength_m']:.3e} m`")
            st.markdown(f"- Slit separation: `{meta['slit_separation_mm']:.2f} mm` → `{meta['slit_separation_m']:.3e} m`")
            st.markdown(f"- Screen distance: `{meta['screen_distance_m']:.2f} m`")
        with meta_c2:
            st.markdown("**Output & Unit Metadata**")
            st.markdown(f"- Fringe spacing: `{meta['fringe_spacing_mm']:.4f} mm` (`{meta['fringe_spacing_m']:.3e} m`)")
            st.markdown(f"- First-order angle θ₁: `{meta['first_order_angle_mrad']:.3f} mrad`")
            st.markdown(f"- Intensity units: `{meta['units']['intensity']}`")
            st.markdown(f"- Position units: `{meta['units']['screen_position']}`")
        st.caption(f"Model: {meta['model_info']['model_name']} — {meta['model_info']['caveat']}")

except ValueError as exc:
    st.warning(f"Simulation parameter check: {exc}", icon="⚠️")
except Exception:
    st.error(
        "The physics simulation encountered an unexpected error. Try clicking "
        "'Reset to Default' in the sidebar to restore safe parameter values."
    )
