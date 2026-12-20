import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { selectDemoPlan } from "../src/lib/demoPlans.ts";
import {
  buildDynamicExplanation,
  evaluateIntensityAtMm,
  PHYSICS_LIMITS,
  rgbToHex,
  simulateDoubleSlit,
  wavelengthToRgb,
} from "../src/lib/physics.ts";
import { EXAMPLE_PROMPTS, ExperimentPlanSchema, validatePromptClient } from "../src/lib/schema.ts";

describe("Deterministic Young's double-slit physics engine", () => {
  it("computes exact default SI conversions, fringe spacing, and central peak", () => {
    const res = simulateDoubleSlit({
      wavelengthNm: PHYSICS_LIMITS.wavelengthNm.default,
      slitSeparationMm: PHYSICS_LIMITS.slitSeparationMm.default,
      screenDistanceM: PHYSICS_LIMITS.screenDistanceM.default,
    });

    assert.ok(Math.abs(res.fringeSpacingMm - 3.3) < 1e-9);
    assert.ok(Math.abs(res.fringeSpacingM - 3.3e-3) < 1e-12);
    assert.ok(Math.abs(res.wavelengthM - 550e-9) < 1e-15);
    assert.ok(Math.abs(res.slitSeparationM - 0.25e-3) < 1e-12);

    const center = res.points.reduce((best, pt) =>
      Math.abs(pt.positionMm) < Math.abs(best.positionMm) ? pt : best
    );
    assert.equal(center.positionMm, 0);
    assert.equal(center.intensity, 1);

    for (const pt of res.points) {
      assert.ok(pt.intensity >= 0 && pt.intensity <= 1);
    }
  });

  it("satisfies Δy proportionality laws and destructive minima", () => {
    const base = simulateDoubleSlit({ wavelengthNm: 500, slitSeparationMm: 0.25, screenDistanceM: 1.5 });
    const longerLambda = simulateDoubleSlit({ wavelengthNm: 750, slitSeparationMm: 0.25, screenDistanceM: 1.5 });
    const widerSlits = simulateDoubleSlit({ wavelengthNm: 500, slitSeparationMm: 0.5, screenDistanceM: 1.5 });
    const fartherScreen = simulateDoubleSlit({ wavelengthNm: 500, slitSeparationMm: 0.25, screenDistanceM: 3.0 });

    assert.ok(Math.abs(longerLambda.fringeSpacingMm / base.fringeSpacingMm - 1.5) < 1e-9);
    assert.ok(Math.abs(widerSlits.fringeSpacingMm / base.fringeSpacingMm - 0.5) < 1e-9);
    assert.ok(Math.abs(fartherScreen.fringeSpacingMm / base.fringeSpacingMm - 2.0) < 1e-9);

    const halfSpacingIntensity = evaluateIntensityAtMm(1.65, 550e-9, 0.25e-3, 1.5);
    assert.ok(halfSpacingIntensity < 1e-10);
  });

  it("rejects out-of-range and non-finite inputs", () => {
    assert.throws(() => simulateDoubleSlit({ wavelengthNm: 300, slitSeparationMm: 0.25, screenDistanceM: 1.5 }));
    assert.throws(() => simulateDoubleSlit({ wavelengthNm: 550, slitSeparationMm: 0.01, screenDistanceM: 1.5 }));
    assert.throws(() => simulateDoubleSlit({ wavelengthNm: 550, slitSeparationMm: 0.25, screenDistanceM: 9.0 }));
    assert.throws(() => simulateDoubleSlit({ wavelengthNm: Number.NaN, slitSeparationMm: 0.25, screenDistanceM: 1.5 }));
  });

  it("maps visible wavelengths to valid sRGB hex values and generates dynamic explanations", () => {
    for (const wl of [380, 440, 490, 550, 590, 650, 750]) {
      const rgb = wavelengthToRgb(wl);
      assert.ok(rgb.r >= 0 && rgb.r <= 255);
      assert.ok(rgb.g >= 0 && rgb.g <= 255);
      assert.ok(rgb.b >= 0 && rgb.b <= 255);
      assert.match(rgbToHex(rgb), /^#[0-9A-F]{6}$/);
    }
    assert.ok(wavelengthToRgb(700).r > wavelengthToRgb(700).b);
    assert.ok(wavelengthToRgb(450).b > wavelengthToRgb(450).r);

    const narrow = simulateDoubleSlit({
      wavelengthNm: 380,
      slitSeparationMm: 1.0,
      screenDistanceM: 0.5,
      autoFitFringes: true,
      numFringesToShow: 8,
    });
    assert.ok(Math.abs(narrow.visibleFringeCount - 8) < 1e-6);
    const exp = buildDynamicExplanation(narrow);
    assert.ok(exp.headline.includes("narrower"));
    assert.equal(exp.drivers.length, 3);
  });
});

describe("Zod schema and demo plan routing", () => {
  it("validates prompts and strips outer LaTeX math delimiters", () => {
    assert.equal(validatePromptClient("").valid, false);
    assert.equal(validatePromptClient("   ").valid, false);
    assert.equal(validatePromptClient("hi").valid, false);
    assert.equal(validatePromptClient(EXAMPLE_PROMPTS[0].prompt).valid, true);

    const parsed = ExperimentPlanSchema.parse({
      title: "Sample Test Plan",
      concept: "Coherent monochromatic light produces alternating bright and dark interference fringes.",
      objective: "Examine qualitatively how slit separation changes fringe spacing.",
      apparatus: ["Laser source", "Double-slit slide", "Viewing screen"],
      variables: {
        independent: "Slit separation d",
        dependent: "Fringe spacing Δy",
        controlled: ["Wavelength λ", "Screen distance L"],
      },
      governing_equation: "$$\\Delta y = \\frac{\\lambda L}{d}$$",
      procedure: ["Set baseline parameters.", "Sweep slit separation.", "Observe fringe density."],
      assumptions: ["Far-field regime", "Small-angle approximation"],
      expected_observations: ["Wider slits narrow fringes.", "Closer slits widen fringes."],
    });
    assert.equal(parsed.governing_equation, "\\Delta y = \\frac{\\lambda L}{d}");
  });

  it("routes all three example prompts to matching cached demo plans", () => {
    const expected = ["slit separation", "wavelength", "screen distance"];
    EXAMPLE_PROMPTS.forEach((example, idx) => {
      const { plan } = selectDemoPlan(example.prompt);
      assert.ok(ExperimentPlanSchema.safeParse(plan).success);
      assert.ok(plan.title.toLowerCase().includes(expected[idx]));
    });
  });
});
