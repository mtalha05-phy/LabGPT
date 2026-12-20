"use client";

import { AlertTriangle, FlaskConical, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import type { CSSProperties } from "react";

import {
  nmToMeters,
  mmToMeters,
  PHYSICS_LIMITS,
  rgbToHex,
  spectralBandName,
  wavelengthToRgb,
} from "@/lib/physics";

interface SidebarControlsProps {
  wavelengthNm: number;
  slitSeparationMm: number;
  screenDistanceM: number;
  onWavelengthChange: (value: number) => void;
  onSlitSeparationChange: (value: number) => void;
  onScreenDistanceChange: (value: number) => void;
  onReset: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const VISIBLE_SPECTRUM_GRADIENT =
  "linear-gradient(90deg, #7C3AED 0%, #2563EB 20%, #06B6D4 36%, #22C55E 50%, #EAB308 62%, #F97316 74%, #EF4444 90%, #991B1B 100%)";

export function SidebarControls({
  wavelengthNm,
  slitSeparationMm,
  screenDistanceM,
  onWavelengthChange,
  onSlitSeparationChange,
  onScreenDistanceChange,
  onReset,
  mobileOpen,
  onCloseMobile,
}: SidebarControlsProps) {
  const wlRgb = wavelengthToRgb(wavelengthNm);
  const wlHex = rgbToHex(wlRgb);
  const wlBand = spectralBandName(wavelengthNm);

  const dPercent =
    ((slitSeparationMm - PHYSICS_LIMITS.slitSeparationMm.min) /
      (PHYSICS_LIMITS.slitSeparationMm.max - PHYSICS_LIMITS.slitSeparationMm.min)) *
    100;
  const lPercent =
    ((screenDistanceM - PHYSICS_LIMITS.screenDistanceM.min) /
      (PHYSICS_LIMITS.screenDistanceM.max - PHYSICS_LIMITS.screenDistanceM.min)) *
    100;

  const isDefault =
    wavelengthNm === PHYSICS_LIMITS.wavelengthNm.default &&
    Math.abs(slitSeparationMm - PHYSICS_LIMITS.slitSeparationMm.default) < 1e-6 &&
    Math.abs(screenDistanceM - PHYSICS_LIMITS.screenDistanceM.default) < 1e-6;

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between gap-6 p-5">
      <div className="space-y-6">
        {/* Brand header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/15 text-sky-300 shadow-[0_0_20px_rgba(56,189,248,0.2)]">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-slate-100">LabGPT</p>
              <p className="text-[11px] font-medium uppercase tracking-wider text-sky-300/80">
                Wave Optics MVP
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close simulation controls"
            className="rounded-lg border border-slate-700/70 p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Simulation controls */}
        <div className="space-y-5">
          <div className="flex items-center gap-2 border-b border-slate-800/90 pb-2.5">
            <SlidersHorizontal className="h-4 w-4 text-sky-400" />
            <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-300">
              Simulation Parameters
            </h2>
          </div>

          {/* Wavelength Slider */}
          <div className="space-y-2.5 rounded-xl border border-slate-800/90 bg-[#0B1426] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="slider-wavelength" className="text-xs font-medium text-slate-200">
                Wavelength (λ)
              </label>
              <span className="font-mono text-sm font-semibold text-white">
                {wavelengthNm} <span className="text-xs font-normal text-slate-400">nm</span>
              </span>
            </div>

            <input
              id="slider-wavelength"
              type="range"
              min={PHYSICS_LIMITS.wavelengthNm.min}
              max={PHYSICS_LIMITS.wavelengthNm.max}
              step={PHYSICS_LIMITS.wavelengthNm.step}
              value={wavelengthNm}
              onChange={(e) => onWavelengthChange(Number(e.target.value))}
              className="lab-slider"
              style={
                {
                  background: VISIBLE_SPECTRUM_GRADIENT,
                  "--thumb-color": wlHex,
                  "--thumb-glow": `${wlHex}AA`,
                } as CSSProperties
              }
            />

            <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
              <span>380 nm</span>
              <span>550 nm</span>
              <span>750 nm</span>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#070E1C] px-2.5 py-1.5 text-[11px]">
              <span className="flex items-center gap-2 text-slate-200">
                <span
                  className="inline-block h-3 w-3 rounded-full border border-white/25"
                  style={{
                    backgroundColor: wlHex,
                    boxShadow: `0 0 10px ${wlHex}`,
                  }}
                />
                {wlBand}
              </span>
              <span className="font-mono text-slate-400">
                {nmToMeters(wavelengthNm).toExponential(2)} m
              </span>
            </div>
          </div>

          {/* Slit Separation Slider */}
          <div className="space-y-2.5 rounded-xl border border-slate-800/90 bg-[#0B1426] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="slider-slit" className="text-xs font-medium text-slate-200">
                Slit Separation (d)
              </label>
              <span className="font-mono text-sm font-semibold text-white">
                {slitSeparationMm.toFixed(2)}{" "}
                <span className="text-xs font-normal text-slate-400">mm</span>
              </span>
            </div>

            <input
              id="slider-slit"
              type="range"
              min={PHYSICS_LIMITS.slitSeparationMm.min}
              max={PHYSICS_LIMITS.slitSeparationMm.max}
              step={PHYSICS_LIMITS.slitSeparationMm.step}
              value={slitSeparationMm}
              onChange={(e) => onSlitSeparationChange(Number(e.target.value))}
              className="lab-slider"
              style={
                {
                  background: `linear-gradient(90deg, #0EA5E9 0%, #38BDF8 ${dPercent}%, #1E293B ${dPercent}%, #1E293B 100%)`,
                  "--thumb-color": "#38BDF8",
                  "--thumb-glow": "rgba(56,189,248,0.65)",
                } as CSSProperties
              }
            />

            <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
              <span>0.05 mm</span>
              <span>0.25 mm</span>
              <span>1.00 mm</span>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#070E1C] px-2.5 py-1.5 text-[11px]">
              <span className="text-slate-400">SI units</span>
              <span className="font-mono text-slate-300">
                {mmToMeters(slitSeparationMm).toExponential(2)} m
              </span>
            </div>
          </div>

          {/* Screen Distance Slider */}
          <div className="space-y-2.5 rounded-xl border border-slate-800/90 bg-[#0B1426] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="slider-screen" className="text-xs font-medium text-slate-200">
                Screen Distance (L)
              </label>
              <span className="font-mono text-sm font-semibold text-white">
                {screenDistanceM.toFixed(1)}{" "}
                <span className="text-xs font-normal text-slate-400">m</span>
              </span>
            </div>

            <input
              id="slider-screen"
              type="range"
              min={PHYSICS_LIMITS.screenDistanceM.min}
              max={PHYSICS_LIMITS.screenDistanceM.max}
              step={PHYSICS_LIMITS.screenDistanceM.step}
              value={screenDistanceM}
              onChange={(e) => onScreenDistanceChange(Number(e.target.value))}
              className="lab-slider"
              style={
                {
                  background: `linear-gradient(90deg, #14B8A6 0%, #2DD4BF ${lPercent}%, #1E293B ${lPercent}%, #1E293B 100%)`,
                  "--thumb-color": "#2DD4BF",
                  "--thumb-glow": "rgba(45,212,191,0.65)",
                } as CSSProperties
              }
            />

            <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
              <span>0.5 m</span>
              <span>1.5 m</span>
              <span>5.0 m</span>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#070E1C] px-2.5 py-1.5 text-[11px]">
              <span className="text-slate-400">SI units</span>
              <span className="font-mono text-slate-300">{screenDistanceM.toFixed(2)} m</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onReset}
            disabled={isDefault}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/60 px-3.5 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-sky-500/50 hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to Default
          </button>

          <p className="text-[11px] leading-relaxed text-slate-400">
            Adjusting sliders updates the deterministic physics simulation locally and{" "}
            <span className="text-slate-200">never clears your plan</span> or calls the AI API.
          </p>
        </div>
      </div>

      {/* App Overview & Limitations Notice */}
      <div className="space-y-2.5 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3.5">
        <div className="flex items-center gap-2 text-amber-300">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span className="text-[11px] font-semibold uppercase tracking-wider">
            Overview &amp; Limits
          </span>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-300/90">
          AI designs the conceptual plan; deterministic TypeScript computes every SI conversion,
          intensity value, and graph.
        </p>
        <p className="text-[11px] leading-relaxed text-amber-200/85">
          All visuals show an idealized far-field, small-angle simulation—not a physical lab
          measurement.
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent left sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:block lg:h-screen lg:w-80 lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-slate-800/80 lg:bg-[#081020]/95">
        {sidebarContent}
      </aside>

      {/* Mobile collapsible slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[min(21rem,88vw)] overflow-y-auto border-r border-slate-700/80 bg-[#081020] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
