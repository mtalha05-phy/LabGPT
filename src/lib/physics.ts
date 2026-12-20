/**
 * Deterministic physics simulation engine for Young's Double-Slit Interference.
 *
 * Strictly isolated from AI/LLM code: every numerical calculation, SI-unit conversion,
 * range check, and visible-light spectral mapping runs deterministically here.
 *
 * Physical Model (Idealized Far-Field / Fraunhofer, Small-Angle Approximation):
 *   Fringe spacing:
 *     Δy = (λ · L) / d
 *   Normalized intensity distribution:
 *     I(y) / I_0 = cos²(π · d · y / (λ · L))
 */

export const PHYSICS_LIMITS = {
  wavelengthNm: { min: 380, max: 750, step: 1, default: 550 },
  slitSeparationMm: { min: 0.05, max: 1.0, step: 0.01, default: 0.25 },
  screenDistanceM: { min: 0.5, max: 5.0, step: 0.1, default: 1.5 },
  defaultScreenHalfWidthMm: 15.0,
  defaultNumPoints: 601,
  maxNumPoints: 2401,
  minSamplesPerFringe: 40,
  smallAngleTanThreshold: 0.1, // ~5.71 deg
} as const;

export const NM_TO_M = 1e-9;
export const MM_TO_M = 1e-3;
export const M_TO_MM = 1e3;

export interface SimulationInput {
  wavelengthNm: number;
  slitSeparationMm: number;
  screenDistanceM: number;
  screenHalfWidthMm?: number;
  autoFitFringes?: boolean;
  numFringesToShow?: number;
  numPoints?: number;
}

export interface IntensityPoint {
  positionMm: number;
  intensity: number;
  fringeOrder: number;
}

export interface RGBColor {
  r: number;
  g: number;
  b: number;
}

export interface SimulationUnits {
  wavelengthInput: string;
  wavelengthSI: string;
  slitSeparationInput: string;
  slitSeparationSI: string;
  screenDistance: string;
  screenPosition: string;
  fringeSpacing: string;
  intensity: string;
  firstOrderAngle: string;
}

export interface SimulationResult {
  points: IntensityPoint[];
  fringeSpacingMm: number;
  fringeSpacingM: number;
  firstOrderAngleMrad: number;
  wavelengthNm: number;
  wavelengthM: number;
  slitSeparationMm: number;
  slitSeparationM: number;
  screenDistanceM: number;
  screenHalfWidthMm: number;
  visibleFringeCount: number;
  smallAngleValid: boolean;
  isAliased: boolean;
  colorRgb: RGBColor;
  colorHex: string;
  plotStrokeHex: string;
  spectralBand: string;
  units: SimulationUnits;
  modelName: string;
  intensityFormulaLatex: string;
  fringeSpacingFormulaLatex: string;
}

export interface DynamicExplanation {
  headline: string;
  baselineSpacingMm: number;
  ratioToBaseline: number;
  percentChange: number;
  drivers: Array<{ label: string; value: string; description: string }>;
  regimeNotes: string[];
}

function validateFiniteRange(
  value: number,
  label: string,
  min: number,
  max: number,
  unit: string
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new RangeError(`${label} must be a finite numeric value (${unit}).`);
  }
  if (value < min || value > max) {
    throw new RangeError(
      `${label} (${value} ${unit}) is outside the safe physical range [${min} ${unit}, ${max} ${unit}].`
    );
  }
  return value;
}

export function nmToMeters(nm: number): number {
  return nm * NM_TO_M;
}

export function mmToMeters(mm: number): number {
  return mm * MM_TO_M;
}

export function metersToMm(m: number): number {
  return m * M_TO_MM;
}

export function spectralBandName(wavelengthNm: number): string {
  if (wavelengthNm < 440) return "Violet";
  if (wavelengthNm < 485) return "Blue";
  if (wavelengthNm < 510) return "Cyan";
  if (wavelengthNm < 565) return "Green";
  if (wavelengthNm < 590) return "Yellow";
  if (wavelengthNm < 625) return "Orange";
  return "Red";
}

/**
 * Dan Bruton piecewise-linear approximation mapping visible light (380–750 nm)
 * to approximate sRGB values with gentle edge falloff so violet and far red remain
 * visually distinct on a dark optical screen.
 */
export function wavelengthToRgb(wavelengthNm: number, gamma = 0.8): RGBColor {
  const wl = validateFiniteRange(
    wavelengthNm,
    "Wavelength",
    PHYSICS_LIMITS.wavelengthNm.min,
    PHYSICS_LIMITS.wavelengthNm.max,
    "nm"
  );

  let red = 0;
  let green = 0;
  let blue = 0;

  if (wl < 440) {
    red = -(wl - 440) / (440 - 380);
    green = 0;
    blue = 1;
  } else if (wl < 490) {
    red = 0;
    green = (wl - 440) / (490 - 440);
    blue = 1;
  } else if (wl < 510) {
    red = 0;
    green = 1;
    blue = -(wl - 510) / (510 - 490);
  } else if (wl < 580) {
    red = (wl - 510) / (580 - 510);
    green = 1;
    blue = 0;
  } else if (wl < 645) {
    red = 1;
    green = -(wl - 645) / (645 - 580);
    blue = 0;
  } else {
    red = 1;
    green = 0;
    blue = 0;
  }

  let factor = 1.0;
  if (wl < 420) {
    factor = 0.48 + (0.52 * (wl - 380)) / (420 - 380);
  } else if (wl > 660) {
    factor = 0.48 + (0.52 * (750 - wl)) / (750 - 660);
  }

  const toChannel = (raw: number): number => {
    if (raw <= 0) return 0;
    const scaled = Math.pow(raw * factor, gamma);
    return Math.round(Math.max(0, Math.min(1, scaled)) * 255);
  };

  return {
    r: toChannel(red),
    g: toChannel(green),
    b: toChannel(blue),
  };
}

export function rgbToHex({ r, g, b }: RGBColor): string {
  const hex = (n: number) => n.toString(16).padStart(2, "0").toUpperCase();
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

/**
 * Slightly lift ultra-deep violet/red strokes so graph lines remain crisp on dark backgrounds.
 */
function brightenForDarkPlot({ r, g, b }: RGBColor): string {
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (luminance >= 0.38) return rgbToHex({ r, g, b });
  const boost = (c: number) => Math.round(c + (255 - c) * 0.28);
  return rgbToHex({ r: boost(r), g: boost(g), b: boost(b) });
}

/**
 * Evaluate normalized double-slit intensity at a single screen coordinate (mm).
 */
export function evaluateIntensityAtMm(
  positionMm: number,
  wavelengthM: number,
  slitSeparationM: number,
  screenDistanceM: number
): number {
  const positionM = mmToMeters(positionMm);
  const phase = (Math.PI * slitSeparationM * positionM) / (wavelengthM * screenDistanceM);
  const value = Math.cos(phase) ** 2;
  return Math.max(0, Math.min(1, value));
}

/**
 * Compute the complete idealized Young's double-slit interference pattern.
 */
export function simulateDoubleSlit(input: SimulationInput): SimulationResult {
  const wavelengthNm = validateFiniteRange(
    input.wavelengthNm,
    "Wavelength",
    PHYSICS_LIMITS.wavelengthNm.min,
    PHYSICS_LIMITS.wavelengthNm.max,
    "nm"
  );
  const slitSeparationMm = validateFiniteRange(
    input.slitSeparationMm,
    "Slit separation",
    PHYSICS_LIMITS.slitSeparationMm.min,
    PHYSICS_LIMITS.slitSeparationMm.max,
    "mm"
  );
  const screenDistanceM = validateFiniteRange(
    input.screenDistanceM,
    "Screen distance",
    PHYSICS_LIMITS.screenDistanceM.min,
    PHYSICS_LIMITS.screenDistanceM.max,
    "m"
  );

  // Strict SI conversions (all physics evaluated in meters)
  const wavelengthM = nmToMeters(wavelengthNm);
  const slitSeparationM = mmToMeters(slitSeparationMm);

  if (slitSeparationM <= 0) {
    throw new RangeError("Slit separation must be strictly greater than zero.");
  }

  // Approximate fringe spacing: Δy = (λ · L) / d
  const fringeSpacingM = (wavelengthM * screenDistanceM) / slitSeparationM;
  const fringeSpacingMm = metersToMm(fringeSpacingM);

  // First-order angle: tan(θ₁) ≈ λ / d
  const tanTheta1 = wavelengthM / slitSeparationM;
  const firstOrderAngleMrad = Math.atan(tanTheta1) * 1000;
  const smallAngleValid = tanTheta1 < PHYSICS_LIMITS.smallAngleTanThreshold;

  // Viewing screen window half-width (mm)
  let screenHalfWidthMm: number = PHYSICS_LIMITS.defaultScreenHalfWidthMm;
  if (input.autoFitFringes) {
    const fringes = validateFiniteRange(
      input.numFringesToShow ?? 8,
      "Fringes to display",
      2,
      40,
      "fringes"
    );
    screenHalfWidthMm = Math.max(0.5 * fringes * fringeSpacingMm, 0.25);
  } else if (input.screenHalfWidthMm !== undefined) {
    screenHalfWidthMm = validateFiniteRange(
      input.screenHalfWidthMm,
      "Screen half-width",
      0.25,
      200,
      "mm"
    );
  }

  const visibleFringeCount = (2 * screenHalfWidthMm) / fringeSpacingMm;

  // Ensure odd sample count so y = 0.0 hits exact central peak intensity 1.0
  const basePoints = Math.max(201, Math.floor(input.numPoints ?? PHYSICS_LIMITS.defaultNumPoints));
  const requiredPoints = Math.ceil(visibleFringeCount * PHYSICS_LIMITS.minSamplesPerFringe);
  let sampleCount = Math.min(PHYSICS_LIMITS.maxNumPoints, Math.max(basePoints, requiredPoints));
  if (sampleCount % 2 === 0) sampleCount += 1;

  const samplesPerFringe = sampleCount / Math.max(visibleFringeCount, 1e-9);
  const isAliased = samplesPerFringe < 16;

  const points: IntensityPoint[] = new Array(sampleCount);
  const stepMm = (2 * screenHalfWidthMm) / (sampleCount - 1);

  for (let i = 0; i < sampleCount; i++) {
    const positionMm = -screenHalfWidthMm + i * stepMm;
    const intensity = evaluateIntensityAtMm(
      positionMm,
      wavelengthM,
      slitSeparationM,
      screenDistanceM
    );
    points[i] = {
      positionMm: Number(positionMm.toFixed(4)),
      intensity: Number(intensity.toFixed(5)),
      fringeOrder: Number((positionMm / fringeSpacingMm).toFixed(3)),
    };
  }

  const colorRgb = wavelengthToRgb(wavelengthNm);
  const colorHex = rgbToHex(colorRgb);
  const plotStrokeHex = brightenForDarkPlot(colorRgb);
  const spectralBand = spectralBandName(wavelengthNm);

  return {
    points,
    fringeSpacingMm,
    fringeSpacingM,
    firstOrderAngleMrad,
    wavelengthNm,
    wavelengthM,
    slitSeparationMm,
    slitSeparationM,
    screenDistanceM,
    screenHalfWidthMm,
    visibleFringeCount,
    smallAngleValid,
    isAliased,
    colorRgb,
    colorHex,
    plotStrokeHex,
    spectralBand,
    units: {
      wavelengthInput: "nm",
      wavelengthSI: "m",
      slitSeparationInput: "mm",
      slitSeparationSI: "m",
      screenDistance: "m",
      screenPosition: "mm",
      fringeSpacing: "mm",
      intensity: "normalized (0 to 1)",
      firstOrderAngle: "mrad",
    },
    modelName: "Idealized Young's Double-Slit Interference (Fraunhofer, Small-Angle)",
    intensityFormulaLatex: "I(y) = I_0 \\cos^2\\!\\left(\\frac{\\pi d y}{\\lambda L}\\right)",
    fringeSpacingFormulaLatex: "\\Delta y \\approx \\frac{\\lambda L}{d}",
  };
}

/**
 * Generate a deterministic qualitative + quantitative parameter explanation
 * derived directly from verified simulation numbers.
 */
export function buildDynamicExplanation(result: SimulationResult): DynamicExplanation {
  const baselineSpacingMm = metersToMm(
    (nmToMeters(PHYSICS_LIMITS.wavelengthNm.default) * PHYSICS_LIMITS.screenDistanceM.default) /
      mmToMeters(PHYSICS_LIMITS.slitSeparationMm.default)
  );
  const ratioToBaseline = result.fringeSpacingMm / baselineSpacingMm;
  const percentChange = (ratioToBaseline - 1) * 100;

  let headline: string;
  if (Math.abs(percentChange) < 0.5) {
    headline = `At the default baseline configuration, adjacent bright fringes are separated by ${result.fringeSpacingMm.toFixed(2)} mm on the viewing screen.`;
  } else if (percentChange > 0) {
    headline = `Compared with the baseline (${baselineSpacingMm.toFixed(2)} mm), fringes are ${percentChange.toFixed(1)}% wider (${ratioToBaseline.toFixed(2)}× baseline), making individual bands easier to resolve.`;
  } else {
    headline = `Compared with the baseline (${baselineSpacingMm.toFixed(2)} mm), fringes are ${Math.abs(percentChange).toFixed(1)}% narrower (${ratioToBaseline.toFixed(2)}× baseline), packing more bands into the same screen width.`;
  }

  const wlDelta = result.wavelengthNm - PHYSICS_LIMITS.wavelengthNm.default;
  const dDelta = result.slitSeparationMm - PHYSICS_LIMITS.slitSeparationMm.default;
  const lDelta = result.screenDistanceM - PHYSICS_LIMITS.screenDistanceM.default;

  const drivers = [
    {
      label: "Wavelength (λ)",
      value: `${result.wavelengthNm.toFixed(0)} nm · ${result.spectralBand}`,
      description:
        Math.abs(wlDelta) < 5
          ? "At the 550 nm green baseline. Shifting toward red widens Δy; shifting toward violet narrows Δy (Δy ∝ λ)."
          : wlDelta > 0
            ? "Longer (redder) wavelength directly increases fringe spacing because Δy ∝ λ."
            : "Shorter (bluer) wavelength directly decreases fringe spacing because Δy ∝ λ.",
    },
    {
      label: "Slit Separation (d)",
      value: `${result.slitSeparationMm.toFixed(2)} mm`,
      description:
        Math.abs(dDelta) < 0.01
          ? "At the 0.25 mm baseline. Decreasing d spreads bright fringes outward sharply (Δy ∝ 1/d)."
          : dDelta > 0
            ? "Wider slit separation compresses fringes together inversely because Δy ∝ 1/d."
            : "Narrower slit separation spreads fringes widely across the screen because Δy ∝ 1/d.",
    },
    {
      label: "Screen Distance (L)",
      value: `${result.screenDistanceM.toFixed(1)} m`,
      description:
        Math.abs(lDelta) < 0.05
          ? "At the 1.5 m baseline. Moving the screen farther scales fringe spacing upward linearly (Δy ∝ L)."
          : lDelta > 0
            ? "Farther screen distance stretches the fringe pattern linearly because Δy ∝ L."
            : "Closer screen distance compresses the fringe pattern linearly because Δy ∝ L.",
    },
  ];

  const regimeNotes: string[] = [];
  if (!result.smallAngleValid) {
    regimeNotes.push(
      `The first-order angle is moderately large (θ₁ ≈ ${result.firstOrderAngleMrad.toFixed(1)} mrad), so d·sin(θ) = mλ begins to diverge slightly from the small-angle approximation.`
    );
  }
  if (result.isAliased) {
    regimeNotes.push(
      `Approximately ${Math.round(result.visibleFringeCount)} fringes fall inside the fixed screen window, exceeding chart resolution. Toggle "Auto-fit screen width" to zoom in cleanly.`
    );
  } else if (result.visibleFringeCount < 2) {
    regimeNotes.push(
      `Fewer than two full fringes appear inside the fixed screen window. Toggle "Auto-fit screen width" to inspect multiple adjacent bright and dark bands.`
    );
  }

  return {
    headline,
    baselineSpacingMm,
    ratioToBaseline,
    percentChange,
    drivers,
    regimeNotes,
  };
}
