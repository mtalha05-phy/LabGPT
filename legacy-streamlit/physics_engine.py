"""Deterministic physics simulation engine for Young's Double-Slit Interference.

All numerical calculations, SI-unit conversions, input validation, and visible-light
color mappings live exclusively in this module. No AI/LLM calls occur here.

Physical Model (Idealized Far-Field / Fraunhofer, Small-Angle Approximation):
    Fringe spacing:
        Δy = (λ · L) / d
    Normalized intensity distribution:
        I(y) / I_0 = cos²(π · d · y / (λ · L))

Assumptions:
    - Monochromatic, spatially and temporally coherent light source.
    - Negligible single-slit diffraction envelope (infinitely narrow slits, a << d).
    - Far-field (Fraunhofer) regime where L >> d and L >> λ.
    - Small-angle approximation (sin θ ≈ tan θ ≈ y / L).
"""

from __future__ import annotations

from dataclasses import dataclass
import math
from typing import Any

import numpy as np

# Safe physical slider & validation bounds (consistent with the Streamlit UI)
WAVELENGTH_MIN_NM: float = 380.0
WAVELENGTH_MAX_NM: float = 750.0
DEFAULT_WAVELENGTH_NM: float = 550.0

SLIT_SEPARATION_MIN_MM: float = 0.05
SLIT_SEPARATION_MAX_MM: float = 1.00
DEFAULT_SLIT_SEPARATION_MM: float = 0.25

SCREEN_DISTANCE_MIN_M: float = 0.5
SCREEN_DISTANCE_MAX_M: float = 5.0
DEFAULT_SCREEN_DISTANCE_M: float = 1.5

DEFAULT_SCREEN_HALF_WIDTH_MM: float = 15.0
DEFAULT_NUM_POINTS: int = 1601
MAX_NUM_POINTS: int = 6001
MIN_SAMPLES_PER_FRINGE: int = 50
SMALL_ANGLE_TAN_THRESHOLD: float = 0.1  # ~5.71 degrees

# Unit conversion factors to SI base unit (meters)
NM_TO_M: float = 1e-9
MM_TO_M: float = 1e-3
M_TO_MM: float = 1e3


@dataclass(frozen=True)
class SimulationResult:
    """Container for verified Young's double-slit simulation outputs and metadata."""

    screen_position_mm: np.ndarray
    normalized_intensity: np.ndarray
    fringe_spacing_mm: float
    fringe_spacing_m: float
    first_order_angle_mrad: float
    wavelength_nm: float
    wavelength_m: float
    slit_separation_mm: float
    slit_separation_m: float
    screen_distance_m: float
    screen_half_width_mm: float
    visible_fringe_count: float
    small_angle_valid: bool
    is_aliased: bool
    color_rgb: tuple[int, int, int]
    color_hex: str
    spectral_band: str
    units: dict[str, str]
    model_info: dict[str, str]

    def to_metadata_dict(self) -> dict[str, Any]:
        """Return scalar parameters, results, and unit metadata without large arrays."""
        return {
            "wavelength_nm": self.wavelength_nm,
            "wavelength_m": self.wavelength_m,
            "slit_separation_mm": self.slit_separation_mm,
            "slit_separation_m": self.slit_separation_m,
            "screen_distance_m": self.screen_distance_m,
            "fringe_spacing_mm": self.fringe_spacing_mm,
            "fringe_spacing_m": self.fringe_spacing_m,
            "first_order_angle_mrad": self.first_order_angle_mrad,
            "screen_half_width_mm": self.screen_half_width_mm,
            "visible_fringe_count": self.visible_fringe_count,
            "small_angle_valid": self.small_angle_valid,
            "is_aliased": self.is_aliased,
            "color_rgb": self.color_rgb,
            "color_hex": self.color_hex,
            "spectral_band": self.spectral_band,
            "units": dict(self.units),
            "model_info": dict(self.model_info),
        }


def _validate_range(
    value: float,
    name: str,
    min_value: float,
    max_value: float,
    unit: str,
) -> float:
    """Validate that a numeric input is real, finite, and within physical bounds."""
    if isinstance(value, bool):
        raise ValueError(f"{name} must be a numeric value in {unit}, not a boolean.")

    try:
        numeric = float(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"{name} must be a valid number in {unit}.") from exc

    if not math.isfinite(numeric):
        raise ValueError(f"{name} must be a finite number (got {value!r}).")

    if numeric < min_value or numeric > max_value:
        raise ValueError(
            f"{name} ({numeric:g} {unit}) is outside the safe physical range "
            f"[{min_value:g} {unit}, {max_value:g} {unit}]."
        )

    return numeric


def nm_to_meters(wavelength_nm: float) -> float:
    """Convert wavelength from nanometers (nm) to SI meters (m)."""
    return wavelength_nm * NM_TO_M


def mm_to_meters(length_mm: float) -> float:
    """Convert length from millimeters (mm) to SI meters (m)."""
    return length_mm * MM_TO_M


def meters_to_mm(length_m: float) -> float:
    """Convert length from SI meters (m) to millimeters (mm)."""
    return length_m * M_TO_MM


def wavelength_to_rgb(wavelength_nm: float, gamma: float = 0.8) -> tuple[int, int, int]:
    """Map a visible wavelength (380-750 nm) to an approximate sRGB tuple (0-255).

    Uses Dan Bruton's piecewise-linear spectral approximation with smooth edge
    intensity attenuation so deep violet and far red remain visually distinct
    on a dark interference screen.
    """
    wl = _validate_range(
        wavelength_nm,
        "Wavelength",
        WAVELENGTH_MIN_NM,
        WAVELENGTH_MAX_NM,
        "nm",
    )

    if 380.0 <= wl < 440.0:
        red, green, blue = -(wl - 440.0) / (440.0 - 380.0), 0.0, 1.0
    elif 440.0 <= wl < 490.0:
        red, green, blue = 0.0, (wl - 440.0) / (490.0 - 440.0), 1.0
    elif 490.0 <= wl < 510.0:
        red, green, blue = 0.0, 1.0, -(wl - 510.0) / (510.0 - 490.0)
    elif 510.0 <= wl < 580.0:
        red, green, blue = (wl - 510.0) / (580.0 - 510.0), 1.0, 0.0
    elif 580.0 <= wl < 645.0:
        red, green, blue = 1.0, -(wl - 645.0) / (645.0 - 580.0), 0.0
    else:  # 645.0 <= wl <= 750.0
        red, green, blue = 1.0, 0.0, 0.0

    # Gentle brightness falloff near human visual limits (keeps extremes legible)
    if 380.0 <= wl < 420.0:
        factor = 0.45 + 0.55 * (wl - 380.0) / (420.0 - 380.0)
    elif 420.0 <= wl <= 660.0:
        factor = 1.0
    else:  # 660.0 < wl <= 750.0
        factor = 0.45 + 0.55 * (750.0 - wl) / (750.0 - 660.0)

    def _to_channel(raw: float) -> int:
        if raw <= 0.0:
            return 0
        scaled = (raw * factor) ** gamma
        return int(round(max(0.0, min(1.0, scaled)) * 255))

    return (_to_channel(red), _to_channel(green), _to_channel(blue))


def wavelength_to_hex(wavelength_nm: float) -> str:
    """Convert a visible wavelength (380-750 nm) to a CSS hex color string."""
    r, g, b = wavelength_to_rgb(wavelength_nm)
    return f"#{r:02X}{g:02X}{b:02X}"


def spectral_band_name(wavelength_nm: float) -> str:
    """Return the approximate human-readable color band for a visible wavelength."""
    wl = float(wavelength_nm)
    if wl < 440.0:
        return "Violet"
    if wl < 485.0:
        return "Blue"
    if wl < 510.0:
        return "Cyan"
    if wl < 565.0:
        return "Green"
    if wl < 590.0:
        return "Yellow"
    if wl < 625.0:
        return "Orange"
    return "Red"


def simulate_double_slit(
    wavelength_nm: float = DEFAULT_WAVELENGTH_NM,
    slit_separation_mm: float = DEFAULT_SLIT_SEPARATION_MM,
    screen_distance_m: float = DEFAULT_SCREEN_DISTANCE_M,
    *,
    screen_half_width_mm: float | None = None,
    auto_fit_fringes: bool = False,
    num_fringes_to_show: float = 8.0,
    num_points: int = DEFAULT_NUM_POINTS,
) -> SimulationResult:
    """Compute the idealized far-field Young's double-slit interference pattern.

    Args:
        wavelength_nm: Light wavelength in nanometers (380 to 750 nm).
        slit_separation_mm: Center-to-center slit separation in millimeters (0.05 to 1.00 mm).
        screen_distance_m: Distance from slits to viewing screen in meters (0.5 to 5.0 m).
        screen_half_width_mm: Half-width of the viewing screen in millimeters. Defaults to 15.0 mm
            when ``auto_fit_fringes`` is False.
        auto_fit_fringes: If True, dynamically scales the screen width to display approximately
            ``num_fringes_to_show`` bright fringes across the full plot.
        num_fringes_to_show: Approximate number of fringes to span when ``auto_fit_fringes`` is True.
        num_points: Baseline number of spatial samples across the screen.

    Returns:
        SimulationResult containing screen positions (mm), normalized intensity (0 to 1),
        fringe spacing (mm), color metadata, and SI unit metadata.

    Raises:
        ValueError: If any input parameter is non-numeric, non-finite, or outside safe bounds.
    """
    wl_nm = _validate_range(
        wavelength_nm, "Wavelength", WAVELENGTH_MIN_NM, WAVELENGTH_MAX_NM, "nm"
    )
    d_mm = _validate_range(
        slit_separation_mm,
        "Slit separation",
        SLIT_SEPARATION_MIN_MM,
        SLIT_SEPARATION_MAX_MM,
        "mm",
    )
    screen_l_m = _validate_range(
        screen_distance_m,
        "Screen distance",
        SCREEN_DISTANCE_MIN_M,
        SCREEN_DISTANCE_MAX_M,
        "m",
    )

    if not isinstance(num_points, int) or isinstance(num_points, bool) or num_points < 201:
        raise ValueError("num_points must be an integer >= 201 for accurate sampling.")

    # Strict SI-unit conversions (all physics equations evaluated in meters)
    wl_m = nm_to_meters(wl_nm)
    d_m = mm_to_meters(d_mm)

    if d_m <= 0.0:
        raise ValueError("Slit separation must be strictly positive.")

    # Approximate fringe spacing in the far-field, small-angle limit: Δy = (λ · L) / d
    fringe_spacing_m = (wl_m * screen_l_m) / d_m
    fringe_spacing_mm = meters_to_mm(fringe_spacing_m)

    # First-order angle approximation tan(θ₁) ≈ Δy / L = λ / d
    tan_theta_1 = wl_m / d_m
    first_order_angle_mrad = math.atan(tan_theta_1) * 1000.0
    small_angle_valid = tan_theta_1 < SMALL_ANGLE_TAN_THRESHOLD

    # Determine viewing screen window (in mm)
    if auto_fit_fringes:
        target_fringes = _validate_range(
            num_fringes_to_show, "Fringes to show", 2.0, 40.0, "fringes"
        )
        half_width_mm = max(0.5 * target_fringes * fringe_spacing_mm, 0.25)
    elif screen_half_width_mm is None:
        half_width_mm = DEFAULT_SCREEN_HALF_WIDTH_MM
    else:
        half_width_mm = _validate_range(
            screen_half_width_mm, "Screen half-width", 0.25, 200.0, "mm"
        )

    visible_fringe_count = (2.0 * half_width_mm) / fringe_spacing_mm

    # Choose sufficient odd sample count so y = 0 hits exact peak intensity 1.0
    required_points = int(math.ceil(visible_fringe_count * MIN_SAMPLES_PER_FRINGE))
    sample_count = min(MAX_NUM_POINTS, max(num_points, required_points))
    if sample_count % 2 == 0:
        sample_count += 1

    # Warn if fixed-window sampling falls below a crisp resolution threshold
    samples_per_fringe = sample_count / max(visible_fringe_count, 1e-9)
    is_aliased = samples_per_fringe < 16.0

    # Generate screen coordinates in SI meters, then convert to mm for display
    half_width_m = mm_to_meters(half_width_mm)
    screen_position_m = np.linspace(-half_width_m, half_width_m, sample_count, dtype=np.float64)
    screen_position_mm = screen_position_m * M_TO_MM

    # Idealized cosine-squared interference intensity: I(y)/I_0 = cos²(π · d · y / (λ · L))
    phase_argument = (math.pi * d_m * screen_position_m) / (wl_m * screen_l_m)
    normalized_intensity = np.square(np.cos(phase_argument))
    normalized_intensity = np.clip(normalized_intensity, 0.0, 1.0)

    color_rgb = wavelength_to_rgb(wl_nm)
    color_hex = f"#{color_rgb[0]:02X}{color_rgb[1]:02X}{color_rgb[2]:02X}"
    band = spectral_band_name(wl_nm)

    return SimulationResult(
        screen_position_mm=screen_position_mm,
        normalized_intensity=normalized_intensity,
        fringe_spacing_mm=fringe_spacing_mm,
        fringe_spacing_m=fringe_spacing_m,
        first_order_angle_mrad=first_order_angle_mrad,
        wavelength_nm=wl_nm,
        wavelength_m=wl_m,
        slit_separation_mm=d_mm,
        slit_separation_m=d_m,
        screen_distance_m=screen_l_m,
        screen_half_width_mm=half_width_mm,
        visible_fringe_count=visible_fringe_count,
        small_angle_valid=small_angle_valid,
        is_aliased=is_aliased,
        color_rgb=color_rgb,
        color_hex=color_hex,
        spectral_band=band,
        units={
            "wavelength_input": "nm",
            "wavelength_si": "m",
            "slit_separation_input": "mm",
            "slit_separation_si": "m",
            "screen_distance": "m",
            "screen_position": "mm",
            "fringe_spacing": "mm",
            "intensity": "normalized (0 to 1)",
            "first_order_angle": "mrad",
        },
        model_info={
            "model_name": "Idealized Young's Double-Slit Interference (Fraunhofer, Small-Angle)",
            "intensity_formula": r"I(y) = I_0 \cos^2\!\left(\frac{\pi d y}{\lambda L}\right)",
            "fringe_spacing_formula": r"\Delta y \approx \frac{\lambda L}{d}",
            "caveat": (
                "Excludes single-slit diffraction envelope, finite slit width, "
                "partial coherence, and experimental noise."
            ),
        },
    )


def build_dynamic_explanation(result: SimulationResult) -> dict[str, Any]:
    """Build a deterministic physics explanation describing the current slider state."""
    baseline_wl_m = nm_to_meters(DEFAULT_WAVELENGTH_NM)
    baseline_d_m = mm_to_meters(DEFAULT_SLIT_SEPARATION_MM)
    baseline_spacing_mm = meters_to_mm(
        (baseline_wl_m * DEFAULT_SCREEN_DISTANCE_M) / baseline_d_m
    )

    ratio = result.fringe_spacing_mm / baseline_spacing_mm
    pct_diff = (ratio - 1.0) * 100.0

    if abs(pct_diff) < 0.5:
        comparison = (
            f"At the default baseline settings, the bright fringes are spaced "
            f"**{result.fringe_spacing_mm:.2f} mm** apart across the screen."
        )
    elif pct_diff > 0:
        comparison = (
            f"Compared with the default configuration ({baseline_spacing_mm:.2f} mm), "
            f"the fringes are **{pct_diff:.1f}% wider** (**{ratio:.2f}×** the baseline spacing), "
            f"making individual bands easier to resolve."
        )
    else:
        comparison = (
            f"Compared with the default configuration ({baseline_spacing_mm:.2f} mm), "
            f"the fringes are **{abs(pct_diff):.1f}% narrower** (**{ratio:.2f}×** the baseline spacing), "
            f"packing more interference bands onto the same screen width."
        )

    drivers: list[str] = []
    wl_delta = result.wavelength_nm - DEFAULT_WAVELENGTH_NM
    if abs(wl_delta) >= 5:
        direction = "Longer (redder)" if wl_delta > 0 else "Shorter (bluer)"
        effect = "increases" if wl_delta > 0 else "decreases"
        drivers.append(
            f"**Wavelength ({result.wavelength_nm:.0f} nm, {result.spectral_band}):** "
            f"{direction} wavelength directly {effect} Δy because Δy ∝ λ."
        )
    else:
        drivers.append(
            f"**Wavelength ({result.wavelength_nm:.0f} nm, {result.spectral_band}):** "
            "Near the 550 nm green baseline; shifting toward red widens fringes, while violet narrows them."
        )

    d_delta = result.slit_separation_mm - DEFAULT_SLIT_SEPARATION_MM
    if abs(d_delta) >= 0.01:
        direction = "Wider" if d_delta > 0 else "Narrower"
        effect = "compresses" if d_delta > 0 else "spreads out"
        drivers.append(
            f"**Slit separation ({result.slit_separation_mm:.2f} mm):** "
            f"{direction} slit spacing {effect} the pattern inversely because Δy ∝ 1/d."
        )
    else:
        drivers.append(
            f"**Slit separation ({result.slit_separation_mm:.2f} mm):** "
            "At the 0.25 mm baseline; decreasing d spreads fringes apart sharply (inverse relationship)."
        )

    l_delta = result.screen_distance_m - DEFAULT_SCREEN_DISTANCE_M
    if abs(l_delta) >= 0.05:
        direction = "Farther" if l_delta > 0 else "Closer"
        effect = "stretches" if l_delta > 0 else "compresses"
        drivers.append(
            f"**Screen distance ({result.screen_distance_m:.1f} m):** "
            f"{direction} screen placement {effect} the fringes linearly because Δy ∝ L."
        )
    else:
        drivers.append(
            f"**Screen distance ({result.screen_distance_m:.1f} m):** "
            "At the 1.5 m baseline; moving the screen farther back scales Δy upward proportionally."
        )

    warnings: list[str] = []
    if not result.small_angle_valid:
        warnings.append(
            f"The first-order angle is moderately large (θ₁ ≈ {result.first_order_angle_mrad:.1f} mrad), "
            "so the exact formula d·sin(θ) = mλ begins to diverge slightly from the small-angle approximation."
        )
    if result.is_aliased:
        warnings.append(
            f"Approximately {result.visible_fringe_count:.0f} fringes fall inside the fixed screen window, "
            "which exceeds display sampling density. Enable 'Auto-fit screen width' above to zoom in clearly."
        )
    elif result.visible_fringe_count < 2.0:
        warnings.append(
            "Fewer than two full fringes fit on the current fixed screen width. "
            "Enable 'Auto-fit screen width' above to view multiple adjacent bright and dark bands."
        )

    return {
        "headline_comparison": comparison,
        "baseline_spacing_mm": baseline_spacing_mm,
        "ratio_to_baseline": ratio,
        "parameter_drivers": drivers,
        "regime_notes": warnings,
    }
