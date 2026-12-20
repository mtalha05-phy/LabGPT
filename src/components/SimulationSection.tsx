"use client";

import { Activity, AlertTriangle, ChevronDown, Info, Maximize2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  buildDynamicExplanation,
  evaluateIntensityAtMm,
  PHYSICS_LIMITS,
  simulateDoubleSlit,
  type SimulationResult,
} from "@/lib/physics";

import { MathFormula } from "./MathFormula";

interface SimulationSectionProps {
  wavelengthNm: number;
  slitSeparationMm: number;
  screenDistanceM: number;
  autoFitFringes: boolean;
  onToggleAutoFit: (value: boolean) => void;
}

interface CustomTooltipPayloadItem {
  payload?: {
    positionMm: number;
    intensity: number;
    fringeOrder: number;
  };
}

function IntensityTooltip({
  active,
  payload,
  accentHex,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  accentHex: string;
}) {
  if (!active || !payload || !payload[0]?.payload) return null;
  const pt = payload[0].payload;
  const region =
    pt.intensity >= 0.8 ? "Bright fringe" : pt.intensity <= 0.15 ? "Dark fringe" : "Intermediate";

  return (
    <div className="rounded-xl border border-slate-700/90 bg-[#070E1C]/95 px-3.5 py-2.5 text-xs shadow-xl backdrop-blur">
      <div className="mb-1.5 flex items-center gap-2 font-semibold text-white">
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: accentHex, boxShadow: `0 0 8px ${accentHex}` }}
        />
        <span>{region}</span>
      </div>
      <div className="space-y-1 font-mono text-[11px] text-slate-300">
        <div className="flex justify-between gap-4">
          <span className="text-slate-400">Position (y):</span>
          <span>{pt.positionMm.toFixed(2)} mm</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-400">Intensity I/I₀:</span>
          <span>{pt.intensity.toFixed(3)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-400">Order (m):</span>
          <span>{pt.fringeOrder >= 0 ? `+${pt.fringeOrder.toFixed(2)}` : pt.fringeOrder.toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
}

interface StripHoverState {
  xPercent: number;
  positionMm: number;
  intensity: number;
  region: string;
}

function InterferenceStripCanvas({ result }: { result: SimulationResult }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hover, setHover] = useState<StripHoverState | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const imgData = ctx.createImageData(width, height);
    const data = imgData.data;

    const { r, g, b } = result.colorRgb;
    const halfW = result.screenHalfWidthMm;

    // Precompute 1D screen row for crisp, fast 60fps painting
    for (let x = 0; x < width; x++) {
      const posMm = -halfW + (x / (width - 1)) * (2 * halfW);
      const intensity = evaluateIntensityAtMm(
        posMm,
        result.wavelengthM,
        result.slitSeparationM,
        result.screenDistanceM
      );

      // Gentle optical glow curve so dark fringes remain pitch-black and bright cores vivid
      const brightness = Math.pow(intensity, 0.92);
      const cr = Math.round(3 + (r - 3) * brightness);
      const cg = Math.round(5 + (g - 5) * brightness);
      const cb = Math.round(8 + (b - 8) * brightness);

      for (let y = 0; y < height; y++) {
        // Subtle vertical falloff near top/bottom edges for a realistic projection band look
        const normY = (y / (height - 1)) * 2 - 1;
        const edgeVignette = 1 - 0.14 * normY * normY;
        const idx = (y * width + x) * 4;
        data[idx] = Math.round(cr * edgeVignette);
        data[idx + 1] = Math.round(cg * edgeVignette);
        data[idx + 2] = Math.round(cb * edgeVignette);
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }, [result]);

  const handlePointerMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const positionMm = -result.screenHalfWidthMm + frac * 2 * result.screenHalfWidthMm;
    const intensity = evaluateIntensityAtMm(
      positionMm,
      result.wavelengthM,
      result.slitSeparationM,
      result.screenDistanceM
    );
    const region =
      intensity >= 0.8 ? "Bright fringe" : intensity <= 0.15 ? "Dark fringe" : "Intermediate";

    setHover({ xPercent: frac * 100, positionMm, intensity, region });
  };

  const ticks = useMemo(() => {
    const hw = result.screenHalfWidthMm;
    return [-hw, -hw / 2, 0, hw / 2, hw];
  }, [result.screenHalfWidthMm]);

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-xl border border-slate-700/80 bg-[#030508] shadow-inner">
        <canvas
          ref={canvasRef}
          width={960}
          height={120}
          onMouseMove={handlePointerMove}
          onMouseLeave={() => setHover(null)}
          aria-label={`Simulated 2D interference pattern strip for ${result.wavelengthNm} nm ${result.spectralBand} light`}
          className="block h-[108px] w-full cursor-crosshair sm:h-[124px]"
        />

        {hover && (
          <>
            <div
              className="pointer-events-none absolute inset-y-0 w-px bg-white/75"
              style={{ left: `${hover.xPercent}%` }}
            />
            <div
              className="pointer-events-none absolute top-2 z-10 -translate-x-1/2 rounded-lg border border-slate-600/80 bg-[#070E1C]/95 px-2.5 py-1.5 font-mono text-[10px] text-slate-100 shadow-lg whitespace-nowrap"
              style={{
                left: `${Math.min(86, Math.max(14, hover.xPercent))}%`,
              }}
            >
              <span className="font-semibold text-white">{hover.region}</span> ·{" "}
              {hover.positionMm.toFixed(2)} mm · I/I₀ {hover.intensity.toFixed(3)}
            </div>
          </>
        )}
      </div>

      {/* Synchronized screen ruler */}
      <div className="flex items-center justify-between px-1 font-mono text-[10px] text-slate-400">
        {ticks.map((val, idx) => (
          <span key={idx}>
            {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)} mm
          </span>
        ))}
      </div>
    </div>
  );
}

export function SimulationSection({
  wavelengthNm,
  slitSeparationMm,
  screenDistanceM,
  autoFitFringes,
  onToggleAutoFit,
}: SimulationSectionProps) {
  const [showMeta, setShowMeta] = useState(false);

  const computed = useMemo<{
    result: SimulationResult | null;
    error: string | null;
  }>(() => {
    try {
      const result = simulateDoubleSlit({
        wavelengthNm,
        slitSeparationMm,
        screenDistanceM,
        screenHalfWidthMm: PHYSICS_LIMITS.defaultScreenHalfWidthMm,
        autoFitFringes,
        numFringesToShow: 8,
      });
      return { result, error: null };
    } catch (err) {
      return {
        result: null,
        error:
          err instanceof Error
            ? err.message
            : "An unexpected error occurred while running the physics simulation.",
      };
    }
  }, [wavelengthNm, slitSeparationMm, screenDistanceM, autoFitFringes]);

  if (computed.error || !computed.result) {
    return (
      <section
        id="section-simulation"
        className="rounded-2xl border border-rose-500/35 bg-[#0B1426] p-6"
      >
        <div className="flex items-start gap-3 text-rose-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
          <div>
            <h2 className="text-base font-semibold">Simulation parameter error</h2>
            <p className="mt-1 text-sm text-rose-200/85">
              {computed.error ?? "Unable to compute interference pattern."} Try resetting the
              sidebar controls to default values.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const result = computed.result;
  const explanation = buildDynamicExplanation(result);
  const gradientId = "labgptIntensityGradient";
  const showSpacingMarker = result.fringeSpacingMm <= result.screenHalfWidthMm * 0.92;

  return (
    <section
      id="section-simulation"
      className="space-y-5 rounded-2xl border border-slate-800/90 bg-[#0B1426]/90 p-5 shadow-lg shadow-black/20 sm:p-6"
    >
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-teal-400">
            Step 03 · Deterministic TypeScript Physics Engine
          </p>
          <h2 className="mt-0.5 flex items-center gap-2 text-xl font-semibold tracking-tight text-white">
            <Activity className="h-5 w-5 text-teal-400" />
            Interactive Simulation &amp; Graphs
          </h2>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700/80 bg-[#070E1C] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-sky-500/45">
          <input
            type="checkbox"
            checked={autoFitFringes}
            onChange={(e) => onToggleAutoFit(e.target.checked)}
            className="h-3.5 w-3.5 rounded accent-sky-400"
          />
          <Maximize2 className="h-3.5 w-3.5 text-sky-400" />
          Auto-fit screen width (~8 fringes)
        </label>
      </div>

      {/* 4 Summary Metric Cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#081020] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Fringe Spacing (Δy)
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-white">
            {result.fringeSpacingMm.toFixed(2)}{" "}
            <span className="text-sm font-medium text-slate-400">mm</span>
          </p>
          <p className="mt-1 font-mono text-[11px] text-slate-400">
            {result.fringeSpacingM.toExponential(2)} m · θ₁ ≈{" "}
            {result.firstOrderAngleMrad.toFixed(2)} mrad
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#081020] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Wavelength (λ)
          </p>
          <p className="mt-1 flex items-center gap-2 font-mono text-2xl font-bold tracking-tight text-white">
            {result.wavelengthNm.toFixed(0)}
            <span className="text-sm font-medium text-slate-400">nm</span>
            <span
              className="ml-auto h-3.5 w-3.5 rounded-full border border-white/25"
              style={{
                backgroundColor: result.colorHex,
                boxShadow: `0 0 12px ${result.colorHex}`,
              }}
            />
          </p>
          <p className="mt-1 font-mono text-[11px] text-slate-400">
            {result.spectralBand} · {result.wavelengthM.toExponential(2)} m
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#081020] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Slit Separation (d)
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-white">
            {result.slitSeparationMm.toFixed(2)}{" "}
            <span className="text-sm font-medium text-slate-400">mm</span>
          </p>
          <p className="mt-1 font-mono text-[11px] text-slate-400">
            SI: {result.slitSeparationM.toExponential(2)} m
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#081020] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Screen Distance (L)
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-white">
            {result.screenDistanceM.toFixed(1)}{" "}
            <span className="text-sm font-medium text-slate-400">m</span>
          </p>
          <p className="mt-1 font-mono text-[11px] text-slate-400">
            ±{result.screenHalfWidthMm.toFixed(1)} mm ({result.visibleFringeCount.toFixed(1)} bands)
          </p>
        </div>
      </div>

      {/* Visual 1: Interactive Recharts Intensity Graph */}
      <div className="rounded-xl border border-slate-800 bg-[#070E1C] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Normalized Intensity vs. Screen Position
            </h3>
            <p className="text-[11px] text-slate-400">
              Hover to inspect screen coordinate y (mm), I/I₀, and approximate fringe order m.
            </p>
          </div>
          {showSpacingMarker && (
            <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-1 font-mono text-[11px] text-sky-300">
              Δy marker: 0 → {result.fringeSpacingMm.toFixed(2)} mm
            </span>
          )}
        </div>

        <div className="h-[290px] w-full sm:h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={result.points} margin={{ top: 14, right: 16, left: -8, bottom: 18 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={result.plotStrokeHex} stopOpacity={0.42} />
                  <stop offset="100%" stopColor={result.plotStrokeHex} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#1A2942" strokeDasharray="3 3" vertical={true} />
              <XAxis
                dataKey="positionMm"
                type="number"
                domain={[-result.screenHalfWidthMm, result.screenHalfWidthMm]}
                tickCount={7}
                stroke="#64748B"
                tick={{ fill: "#94A3B8", fontSize: 11, fontFamily: "monospace" }}
                tickFormatter={(v: number) => `${v.toFixed(v % 1 === 0 ? 0 : 1)}`}
                label={{
                  value: "Screen Position y (mm)",
                  position: "insideBottom",
                  offset: -10,
                  fill: "#94A3B8",
                  fontSize: 11,
                }}
              />
              <YAxis
                domain={[0, 1.08]}
                ticks={[0, 0.25, 0.5, 0.75, 1]}
                stroke="#64748B"
                tick={{ fill: "#94A3B8", fontSize: 11, fontFamily: "monospace" }}
                label={{
                  value: "I / I₀",
                  angle: -90,
                  position: "insideLeft",
                  offset: 18,
                  fill: "#94A3B8",
                  fontSize: 11,
                }}
              />
              <Tooltip
                content={<IntensityTooltip accentHex={result.plotStrokeHex} />}
                cursor={{ stroke: "#94A3B8", strokeDasharray: "3 3", strokeOpacity: 0.6 }}
              />
              {showSpacingMarker && (
                <>
                  <ReferenceLine
                    x={0}
                    stroke="#94A3B8"
                    strokeDasharray="4 4"
                    strokeOpacity={0.55}
                    label={{
                      value: "m=0",
                      position: "top",
                      fill: "#CBD5E1",
                      fontSize: 10,
                    }}
                  />
                  <ReferenceLine
                    x={result.fringeSpacingMm}
                    stroke="#38BDF8"
                    strokeDasharray="4 4"
                    strokeOpacity={0.75}
                    label={{
                      value: "m=1",
                      position: "top",
                      fill: "#7DD3FC",
                      fontSize: 10,
                    }}
                  />
                </>
              )}
              <Area
                type="monotone"
                dataKey="intensity"
                stroke={result.plotStrokeHex}
                strokeWidth={2.2}
                fill={`url(#${gradientId})`}
                isAnimationActive={false}
                activeDot={{
                  r: 4,
                  fill: result.colorHex,
                  stroke: "#FFFFFF",
                  strokeWidth: 1.5,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Visual 2: Simulated 2D Interference Pattern Strip */}
      <div className="rounded-xl border border-slate-800 bg-[#070E1C] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Simulated 2D Interference Pattern Strip
            </h3>
            <p className="text-[11px] text-slate-400">
              Real-time optical projection tinted to {result.wavelengthNm.toFixed(0)} nm (
              {result.spectralBand}) visible light. Move cursor over the strip to sample intensity.
            </p>
          </div>
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-[#050A14] px-2.5 py-1 font-mono text-[11px] text-slate-200"
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: result.colorHex, boxShadow: `0 0 8px ${result.colorHex}` }}
            />
            {result.colorHex}
          </span>
        </div>

        <InterferenceStripCanvas result={result} />
      </div>

      {/* Dynamic Explanation & Governing Equations */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-800 bg-[#081020] p-4 lg:col-span-7">
          <h3 className="text-sm font-semibold text-white">Live Parameter Interpretation</h3>
          <p className="text-sm leading-relaxed text-slate-300">{explanation.headline}</p>

          <div className="grid gap-2.5 sm:grid-cols-3">
            {explanation.drivers.map((driver) => (
              <div
                key={driver.label}
                className="rounded-lg border border-slate-800/90 bg-[#060C18] p-3"
              >
                <p className="text-[11px] font-semibold text-sky-300">{driver.label}</p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-200">{driver.value}</p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                  {driver.description}
                </p>
              </div>
            ))}
          </div>

          {explanation.regimeNotes.map((note, idx) => (
            <div
              key={idx}
              className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-100"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>{note}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-xl border border-sky-500/25 bg-gradient-to-br from-sky-500/[0.08] via-[#081020] to-teal-500/[0.06] p-4 lg:col-span-5">
          <div>
            <h3 className="text-sm font-semibold text-white">Governing Equations</h3>
            <p className="mt-1 text-[11px] text-slate-400">
              Normalized far-field intensity distribution:
            </p>
            <div className="mt-1 rounded-lg border border-slate-800/80 bg-[#050A14]/90 px-3 py-2 text-center">
              <MathFormula latex={result.intensityFormulaLatex} displayMode />
            </div>

            <p className="mt-3 text-[11px] text-slate-400">
              Small-angle fringe spacing approximation:
            </p>
            <div className="mt-1 rounded-lg border border-slate-800/80 bg-[#050A14]/90 px-3 py-2 text-center">
              <MathFormula latex={result.fringeSpacingFormulaLatex} displayMode />
            </div>
          </div>

          <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Info className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            Computed deterministically in SI units (meters) via{" "}
            <code className="font-mono text-sky-300">src/lib/physics.ts</code>.
          </p>
        </div>
      </div>

      {/* Collapsible SI Unit & Model Metadata */}
      <div className="overflow-hidden rounded-xl border border-slate-800/90 bg-[#081020]">
        <button
          type="button"
          onClick={() => setShowMeta((v) => !v)}
          aria-expanded={showMeta}
          className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-medium text-slate-300 transition hover:bg-slate-800/40 hover:text-white"
        >
          <span>Verified SI Unit Conversions &amp; Simulation Metadata</span>
          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition-transform ${
              showMeta ? "rotate-180 text-sky-300" : ""
            }`}
          />
        </button>
        {showMeta && (
          <div className="grid gap-4 border-t border-slate-800/80 px-4 py-3.5 font-mono text-[11px] text-slate-300 sm:grid-cols-2">
            <div className="space-y-1.5">
              <p className="font-sans text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                SI Input Conversions
              </p>
              <p>
                Wavelength: {result.wavelengthNm.toFixed(0)} nm → {result.wavelengthM.toExponential(3)} m
              </p>
              <p>
                Slit separation: {result.slitSeparationMm.toFixed(2)} mm →{" "}
                {result.slitSeparationM.toExponential(3)} m
              </p>
              <p>Screen distance: {result.screenDistanceM.toFixed(2)} m</p>
            </div>
            <div className="space-y-1.5">
              <p className="font-sans text-[11px] font-semibold uppercase tracking-wider text-teal-300">
                Output Metadata
              </p>
              <p>
                Fringe spacing: {result.fringeSpacingMm.toFixed(4)} mm (
                {result.fringeSpacingM.toExponential(3)} m)
              </p>
              <p>First-order angle θ₁: {result.firstOrderAngleMrad.toFixed(3)} mrad</p>
              <p>Samples rendered: {result.points.length} pts (normalized 0–1)</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
