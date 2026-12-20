import type { ExperimentPlan } from "./schema";

function matchesAny(text: string, patterns: readonly RegExp[]): boolean {
  return patterns.some((regex) => regex.test(text));
}

const SLIT_PATTERNS = [
  /\bslit separation\b/,
  /\bslit spacing\b/,
  /\bslit width\b/,
  /\bdistance between (?:the )?slits\b/,
  /\bslit-to-slit\b/,
  /\bdouble[- ]slit\b/,
] as const;

const WAVELENGTH_PATTERNS = [
  /\bwavelengths?\b/,
  /\bcolou?rs?\b/,
  /\bred\b/,
  /\bblue\b/,
  /\bviolet\b/,
  /\bgreen\b/,
  /\byellow\b/,
  /\borange\b/,
  /\bspectrum\b/,
  /\bfrequency\b/,
  /\blambda\b/,
] as const;

const SCREEN_PATTERNS = [
  /\bscreen distance\b/,
  /\bslit-to-screen\b/,
  /\bscreen position\b/,
  /\bdistance to (?:the )?screen\b/,
  /\bmoving the screen\b/,
  /\bscreen farther\b/,
  /\bscreen closer\b/,
] as const;

const OPTICS_PATTERNS = [
  /\bslits?\b/,
  /\binterference\b/,
  /\bfringes?\b/,
  /\bdiffraction\b/,
  /\byoung'?s?\b/,
  /\bwaves?\b/,
  /\blight\b/,
  /\boptics?\b/,
  /\bwavelengths?\b/,
  /\blasers?\b/,
  /\bscreen\b/,
  /\bphase\b/,
] as const;

export interface DemoPlanSelection {
  plan: ExperimentPlan;
  isOffTopic: boolean;
}

export function selectDemoPlan(userPrompt: string): DemoPlanSelection {
  const lower = userPrompt.toLowerCase();
  const isOffTopic = !matchesAny(lower, OPTICS_PATTERNS);
  const hasWavelength = matchesAny(lower, WAVELENGTH_PATTERNS);
  const hasScreen = matchesAny(lower, SCREEN_PATTERNS);
  const hasSlit = matchesAny(lower, SLIT_PATTERNS);

  if (hasWavelength) {
    return {
      isOffTopic,
      plan: {
        title: "Effect of Light Wavelength on Double-Slit Interference Fringes",
        concept:
          "When coherent monochromatic light passes through two closely spaced slits, emerging waves overlap and interfere constructively where the path difference is an integer multiple of the wavelength, and destructively where it is a half-integer multiple. Because the constructive interference condition depends directly on wavelength, changing light color shifts every bright fringe beyond the central maximum.",
        objective:
          "Determine qualitatively and inspect visually in the live simulator how varying the incident wavelength across the visible spectrum alters fringe spacing and perceived screen color.",
        apparatus: [
          "Tunable monochromatic coherent light source (visible spectrum, 380–750 nm)",
          "Opaque barrier containing two narrow, parallel, identical slits",
          "Flat matte viewing screen aligned parallel to the slit plane",
          "Optical bench or linear rail with calibrated position scale",
          "Digital intensity detector or calibrated photodiode array",
        ],
        variables: {
          independent: "Incident light wavelength (λ), swept across the visible spectrum",
          dependent: "Interference fringe spacing (Δy) and intensity profile across the screen",
          controlled: [
            "Center-to-center slit separation (d)",
            "Slit-to-screen distance (L)",
            "Parallel alignment between slit barrier and viewing screen",
            "Monochromatic, spatially coherent beam quality",
          ],
        },
        governing_equation: "\\Delta y = \\frac{\\lambda L}{d}",
        procedure: [
          "Keep slit separation (d) and screen distance (L) fixed at their default baseline values in the sidebar.",
          "Inspect the central bright maximum (m = 0) and adjacent bright fringes at the baseline green wavelength.",
          "Decrease the wavelength gradually toward the violet end of the spectrum and observe both the Recharts line graph and 2D screen strip.",
          "Note qualitatively how fringe density increases as wavelength shortens.",
          "Increase the wavelength slowly toward the red end while holding d and L constant.",
          "Compare relative fringe spacing across violet, green, and red settings using the live summary cards.",
          "Verify that the observed visual trend matches direct proportionality between Δy and λ in the governing equation.",
        ],
        assumptions: [
          "Light source is strictly monochromatic, coherent, and emits plane waves at normal incidence.",
          "Slit-to-screen distance is much larger than slit separation and wavelength (far-field / Fraunhofer regime).",
          "Observation angles remain small so sin(θ) ≈ tan(θ) ≈ y / L holds accurately.",
          "Individual slits are treated as negligibly narrow, omitting the broader single-slit diffraction envelope.",
        ],
        expected_observations: [
          "The central bright fringe remains anchored at y = 0 for every wavelength because the path difference is zero.",
          "Shorter (violet/blue) wavelengths pack bright and dark fringes closer together across the viewing screen.",
          "Longer (orange/red) wavelengths spread the interference pattern outward, increasing adjacent fringe spacing.",
          "The 2D interference strip transitions smoothly across the visible spectrum while dark fringes stay at zero intensity.",
        ],
      },
    };
  }

  if (hasScreen) {
    return {
      isOffTopic,
      plan: {
        title: "Scaling of Double-Slit Fringe Spacing with Screen Distance",
        concept:
          "In Young's double-slit experiment, constructive interference maxima occur at fixed diffraction angles set by the ratio of wavelength to slit separation. As those diverging beams travel a greater distance to the viewing screen, the transverse spacing between neighboring bright bands grows geometrically in direct proportion to screen distance.",
        objective:
          "Investigate how moving the viewing screen closer to or farther from the double slit alters the spatial spacing of bright interference fringes while wavelength and slit separation remain constant.",
        apparatus: [
          "Monochromatic coherent laser source (fixed visible wavelength)",
          "Double-slit slide mounted in a rigid optical holder",
          "Movable viewing screen on a calibrated optical rail",
          "Meter stick or laser rangefinder to measure slit-to-screen distance",
          "Linear light sensor or camera sensor for reading the intensity profile",
        ],
        variables: {
          independent: "Perpendicular distance from the double slit to the viewing screen (L)",
          dependent: "Spatial separation between adjacent bright interference fringes (Δy)",
          controlled: [
            "Incident light wavelength (λ)",
            "Center-to-center slit separation (d)",
            "Perpendicular orientation of the screen to the optical axis",
            "Minimal ambient light (dark-room environment in a physical lab)",
          ],
        },
        governing_equation: "\\Delta y = \\frac{\\lambda L}{d}",
        procedure: [
          "Hold wavelength (λ) and slit separation (d) constant at their default sidebar values.",
          "Move the screen distance slider toward the near limit and examine the tightly packed interference fringes.",
          "Hover over the intensity line graph to inspect the central maximum and neighboring peaks.",
          "Step the screen distance outward in regular increments across the full range.",
          "Watch how both the intensity curve and the 2D fringe strip stretch outward horizontally as L increases.",
          "Review the dynamic explanation card below the charts to confirm linear scaling of Δy with L.",
          "Check any small-angle validity notice when testing extreme parameter combinations.",
        ],
        assumptions: [
          "The viewing screen stays flat and parallel to the double-slit plane throughout the sweep.",
          "Screen distance remains large relative to slit separation (L >> d).",
          "Paraxial (small-angle) geometry applies across the plotted screen window.",
          "Intensity is normalized to peak brightness, excluding inverse-square attenuation with distance.",
        ],
        expected_observations: [
          "Moving the screen closer compresses bright and dark bands so more fringes fit inside the same window.",
          "Moving the screen farther stretches the pattern linearly while keeping the central maximum at y = 0.",
          "Normalized peak intensity remains 1.0 across all distances because relative brightness is plotted.",
          "Angular fringe positions remain unchanged whenever λ and d are held fixed.",
        ],
      },
    };
  }

  if (hasSlit || !isOffTopic) {
    return {
      isOffTopic,
      plan: {
        title: "Dependence of Interference Fringe Spacing on Slit Separation",
        concept:
          "Young's double-slit experiment reveals the wave nature of light through coherent superposition. Waves emerging from two slits separated by distance d arrive at a distant screen with a path difference dependent on d. Closer slits require a wider viewing angle to accumulate a full-wavelength path difference, pushing adjacent bright and dark fringes farther apart.",
        objective:
          "Examine the inverse relationship between center-to-center slit separation (d) and adjacent bright fringe spacing (Δy) while holding wavelength and screen distance constant.",
        apparatus: [
          "Monochromatic coherent light source (visible spectrum laser)",
          "Precision double-slit aperture plate with adjustable slit separation",
          "Rigid optical bench for maintaining fixed alignment",
          "Flat viewing screen positioned parallel to the aperture plane",
          "Digital intensity detector / line-scan optical sensor",
        ],
        variables: {
          independent: "Center-to-center slit separation distance (d)",
          dependent: "Distance between adjacent bright interference fringes (Δy)",
          controlled: [
            "Incident light wavelength (λ)",
            "Slit-to-screen distance (L)",
            "Normal incidence of coherent plane waves on both slits",
            "Idealized narrow-slit geometry (single-slit envelope omitted)",
          ],
        },
        governing_equation: "\\Delta y = \\frac{\\lambda L}{d}",
        procedure: [
          "Verify wavelength (λ) and screen distance (L) are set to their baseline default values.",
          "Examine the initial intensity curve and 2D interference strip around the central bright peak (m = 0).",
          "Gradually increase slit separation (d) using the sidebar slider and observe how adjacent peaks move inward.",
          "Note how the total number of visible fringes grows inside the fixed viewing screen window.",
          "Reduce slit separation toward the lower limit and observe the pronounced widening of the bands.",
          "If fringes become very tight or very wide, enable 'Auto-fit screen width' to frame multiple full bands clearly.",
          "Confirm in the dynamic explanation below the visuals that Δy changes inversely with d.",
        ],
        assumptions: [
          "Far-field (Fraunhofer) diffraction conditions hold (L >> d and L >> λ).",
          "Small-angle approximation applies (sin θ ≈ tan θ ≈ y / L).",
          "Light is perfectly coherent and monochromatic with equal amplitude from both slits.",
          "Single-slit diffraction modulation and experimental imperfections are excluded.",
        ],
        expected_observations: [
          "Increasing slit separation compresses adjacent bright fringes closer together on the screen.",
          "Decreasing slit separation spreads bright and dark bands widely across the viewing window.",
          "Normalized intensity oscillates smoothly between 0 (destructive) and 1 (constructive interference).",
          "The trend between Δy and d is curved and inverse rather than linear.",
        ],
      },
    };
  }

  return {
    isOffTopic: true,
    plan: {
      title: "Young's Double-Slit Interference (MVP Reference Plan)",
      concept:
        "LabGPT's current MVP focuses on Young's double-slit wave interference. Coherent monochromatic waves emerging from two parallel slits overlap on a distant screen, creating alternating bright (constructive) and dark (destructive) fringes following a cosine-squared intensity profile.",
      objective:
        "Explore how wavelength (λ), slit separation (d), and screen distance (L) jointly govern fringe spacing and the visual interference pattern under an idealized far-field optical model.",
      apparatus: [
        "Monochromatic coherent light source (tunable visible wavelength)",
        "Double-slit aperture barrier with adjustable separation",
        "Optical bench and precision alignment mounts",
        "Flat viewing screen perpendicular to the beam axis",
        "Normalized optical intensity readout / sensor array",
      ],
      variables: {
        independent: "Selected optical parameter: wavelength (λ), slit separation (d), or screen distance (L)",
        dependent: "Interference fringe spacing (Δy) and normalized intensity profile I(y)/I₀",
        controlled: [
          "The two optical parameters not currently being swept",
          "Coherent monochromatic illumination assumptions",
          "Parallel alignment between slits and viewing screen",
        ],
      },
      governing_equation: "\\Delta y = \\frac{\\lambda L}{d}",
      procedure: [
        "Start from the baseline parameter defaults in the left sidebar.",
        "Vary one parameter at a time—first wavelength, then slit separation, then screen distance.",
        "Watch how both the Recharts intensity graph and the colored 2D interference strip update instantaneously.",
        "Hover across the graph and screen strip to inspect normalized brightness and fringe order.",
        "Read the dynamic explanation below the visuals to compare each configuration against the baseline.",
      ],
      assumptions: [
        "Idealized far-field (Fraunhofer) geometry with L >> d.",
        "Small-angle approximation sin(θ) ≈ tan(θ) ≈ y / L.",
        "Negligible single-slit diffraction envelope and zero measurement noise.",
      ],
      expected_observations: [
        "Longer wavelengths and larger screen distances both widen bright fringe spacing.",
        "Wider slit separations compress adjacent fringes inversely.",
        "Fringes remain symmetrical around the central bright maximum at y = 0.",
      ],
    },
  };
}
