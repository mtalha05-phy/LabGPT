"use client";

import { Activity, BookOpen, Layers, SlidersHorizontal, Sparkles } from "lucide-react";
import { useCallback, useState } from "react";

import { PHYSICS_LIMITS } from "@/lib/physics";
import {
  PlannerApiResponseSchema,
  validatePromptClient,
  type PlannerApiResponse,
} from "@/lib/schema";

import { ExperimentInput } from "./ExperimentInput";
import { ExperimentPlanView } from "./ExperimentPlanView";
import { SidebarControls } from "./SidebarControls";
import { SimulationSection } from "./SimulationSection";

type WorkspaceTab = "all" | "input" | "plan" | "simulation";

const TABS: Array<{ id: WorkspaceTab; label: string; icon: React.ReactNode }> = [
  { id: "all", label: "All Sections", icon: <Layers className="h-3.5 w-3.5" /> },
  { id: "input", label: "Experiment Input", icon: <Sparkles className="h-3.5 w-3.5" /> },
  { id: "plan", label: "Experiment Plan", icon: <BookOpen className="h-3.5 w-3.5" /> },
  { id: "simulation", label: "Simulation & Graphs", icon: <Activity className="h-3.5 w-3.5" /> },
];

export function LabWorkspace() {
  // Simulation parameters (completely decoupled from AI planner state)
  const [wavelengthNm, setWavelengthNm] = useState<number>(PHYSICS_LIMITS.wavelengthNm.default);
  const [slitSeparationMm, setSlitSeparationMm] = useState<number>(
    PHYSICS_LIMITS.slitSeparationMm.default
  );
  const [screenDistanceM, setScreenDistanceM] = useState<number>(
    PHYSICS_LIMITS.screenDistanceM.default
  );
  const [autoFitFringes, setAutoFitFringes] = useState<boolean>(false);

  // AI planner state (never cleared or re-fetched when sliders change)
  const [prompt, setPrompt] = useState<string>("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoadingPlan, setIsLoadingPlan] = useState<boolean>(false);
  const [plannerResponse, setPlannerResponse] = useState<PlannerApiResponse | null>(null);

  // Layout state
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("all");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);

  const handleResetParameters = useCallback(() => {
    setWavelengthNm(PHYSICS_LIMITS.wavelengthNm.default);
    setSlitSeparationMm(PHYSICS_LIMITS.slitSeparationMm.default);
    setScreenDistanceM(PHYSICS_LIMITS.screenDistanceM.default);
    setAutoFitFringes(false);
  }, []);

  const handlePromptChange = useCallback((value: string) => {
    setPrompt(value);
    setValidationError(null);
    setApiError(null);
  }, []);

  const handleSelectExample = useCallback((examplePrompt: string) => {
    setPrompt(examplePrompt);
    setValidationError(null);
    setApiError(null);
  }, []);

  const handleClearPlan = useCallback(() => {
    setPlannerResponse(null);
    setApiError(null);
  }, []);

  const handleGeneratePlan = useCallback(async () => {
    const check = validatePromptClient(prompt);
    if (!check.valid) {
      setValidationError(check.error);
      setApiError(null);
      return;
    }

    setValidationError(null);
    setApiError(null);
    setIsLoadingPlan(true);

    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });

      const data: unknown = await res.json().catch(() => null);

      if (!res.ok) {
        const message =
          data && typeof data === "object" && "error" in data && typeof data.error === "string"
            ? data.error
            : "Could not generate an experiment plan right now. Please try again.";
        setApiError(message);
        return;
      }

      const parsed = PlannerApiResponseSchema.safeParse(data);
      if (!parsed.success) {
        setApiError(
          "The server returned an unexpected experiment plan format. Please try again."
        );
        return;
      }

      setPlannerResponse(parsed.data);
      if (activeTab === "input") {
        setActiveTab("plan");
      }
    } catch {
      setApiError(
        "Unable to reach the experiment planner endpoint. Check your connection and try again."
      );
    } finally {
      setIsLoadingPlan(false);
    }
  }, [prompt, activeTab]);

  return (
    <div className="min-h-screen bg-[#060B16] text-[#E6EEFC] lg:flex">
      <SidebarControls
        wavelengthNm={wavelengthNm}
        slitSeparationMm={slitSeparationMm}
        screenDistanceM={screenDistanceM}
        onWavelengthChange={setWavelengthNm}
        onSlitSeparationChange={setSlitSeparationMm}
        onScreenDistanceChange={setScreenDistanceM}
        onReset={handleResetParameters}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="scientific-grid flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#060B16]/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open simulation controls"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-sky-400/50 hover:text-white lg:hidden"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-sky-400" />
                Controls
              </button>
              <div className="truncate">
                <h1 className="truncate text-sm font-bold tracking-tight text-white sm:text-base">
                  LabGPT <span className="font-normal text-slate-500">|</span>{" "}
                  <span className="font-medium text-sky-300">
                    Virtual Physics Experiment Designer
                  </span>
                </h1>
              </div>
            </div>

            <span className="hidden shrink-0 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-[11px] font-medium text-teal-200 sm:inline-flex">
              MVP · Young&apos;s Double-Slit Interference
            </span>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          {/* Hero banner */}
          <div className="relative overflow-hidden rounded-2xl border border-sky-500/20 bg-gradient-to-br from-[#0C1D3A] via-[#0B1730] to-[#08222B] p-6 shadow-xl shadow-black/30">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-sky-500/15 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-teal-500/10 blur-3xl"
            />
            <div className="relative space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
                <span className="rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-0.5 text-sky-200">
                  AI Plans the Concept
                </span>
                <span className="rounded-full border border-teal-400/30 bg-teal-500/15 px-2.5 py-0.5 text-teal-200">
                  TypeScript Computes Every Number
                </span>
              </div>
              <p className="max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-[15px]">
                Transform any wave-optics research question into a schema-validated virtual
                experiment plan, then explore Young&apos;s double-slit interference live with
                synchronized Recharts intensity curves and a wavelength-accurate 2D fringe screen.
              </p>
            </div>
          </div>

          {/* Section switcher tabs */}
          <nav
            aria-label="Workspace sections"
            className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800/90 bg-[#081020]/90 p-1.5"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                    isActive
                      ? "bg-sky-500/20 text-sky-200 shadow-inner ring-1 ring-sky-400/40"
                      : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                  {tab.id === "plan" && plannerResponse && (
                    <span className="ml-0.5 h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Sections */}
          <div className="space-y-6">
            {(activeTab === "all" || activeTab === "input") && (
              <ExperimentInput
                prompt={prompt}
                validationError={validationError}
                apiError={apiError}
                isLoading={isLoadingPlan}
                onPromptChange={handlePromptChange}
                onSelectExample={handleSelectExample}
                onSubmit={handleGeneratePlan}
              />
            )}

            {(activeTab === "all" || activeTab === "plan") && (
              <ExperimentPlanView
                response={plannerResponse}
                isLoading={isLoadingPlan}
                onClear={handleClearPlan}
              />
            )}

            {(activeTab === "all" || activeTab === "simulation") && (
              <SimulationSection
                wavelengthNm={wavelengthNm}
                slitSeparationMm={slitSeparationMm}
                screenDistanceM={screenDistanceM}
                autoFitFringes={autoFitFringes}
                onToggleAutoFit={setAutoFitFringes}
              />
            )}
          </div>
        </main>

        <footer className="border-t border-slate-800/70 bg-[#060B16]/80 px-4 py-4 text-center text-[11px] text-slate-500 sm:px-6 lg:px-8">
          LabGPT MVP · Idealized far-field (Fraunhofer), small-angle simulation — not a physical
          laboratory measurement.
        </footer>
      </div>
    </div>
  );
}
