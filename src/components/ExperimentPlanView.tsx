"use client";

import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Info,
  ListChecks,
  Microscope,
  Target,
  Trash2,
  Wrench,
} from "lucide-react";
import { useState } from "react";

import type { PlannerApiResponse } from "@/lib/schema";

import { MathFormula } from "./MathFormula";

interface ExperimentPlanViewProps {
  response: PlannerApiResponse | null;
  isLoading: boolean;
  onClear: () => void;
}

interface AccordionProps {
  title: string;
  icon: React.ReactNode;
  defaultOpen?: boolean;
  count?: number;
  children: React.ReactNode;
}

function PlanAccordion({
  title,
  icon,
  defaultOpen = false,
  count,
  children,
}: AccordionProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-800/90 bg-[#081020]">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-slate-800/40"
      >
        <span className="flex items-center gap-2.5 text-sm font-semibold text-slate-100">
          <span className="text-sky-400">{icon}</span>
          {title}
          {typeof count === "number" && (
            <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-300">
              {count}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
            open ? "rotate-180 text-sky-300" : ""
          }`}
        />
      </button>
      {open && <div className="border-t border-slate-800/80 px-4 py-3.5">{children}</div>}
    </div>
  );
}

function PlanSkeleton() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="flex items-center gap-3">
        <div className="h-6 w-36 rounded-full bg-slate-800" />
        <div className="h-5 w-64 rounded-lg bg-slate-800/80" />
      </div>
      <div className="h-14 rounded-xl bg-amber-500/10" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-32 rounded-xl bg-slate-800/70" />
        <div className="h-32 rounded-xl bg-slate-800/70" />
      </div>
      <div className="h-20 rounded-xl bg-sky-500/10" />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="h-24 rounded-xl bg-slate-800/70" />
        <div className="h-24 rounded-xl bg-slate-800/70" />
        <div className="h-24 rounded-xl bg-slate-800/70" />
      </div>
    </div>
  );
}

export function ExperimentPlanView({
  response,
  isLoading,
  onClear,
}: ExperimentPlanViewProps) {
  return (
    <section
      id="section-plan"
      className="rounded-2xl border border-slate-800/90 bg-[#0B1426]/90 p-5 shadow-lg shadow-black/20 sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-400">
            Step 02 · Validated Qualitative Guidance
          </p>
          <h2 className="mt-0.5 text-xl font-semibold tracking-tight text-white">
            AI-Generated Experiment Plan
          </h2>
        </div>

        {response && !isLoading && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/50 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Plan
          </button>
        )}
      </div>

      {isLoading ? (
        <PlanSkeleton />
      ) : !response ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-700/90 bg-[#070E1C]/70 px-6 py-12 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-700/70 bg-slate-800/50 text-sky-400">
            <Microscope className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-semibold text-slate-200">
            No experiment plan generated yet
          </h3>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
            Enter a physics question above (or click a quick-start example) and select{" "}
            <span className="font-medium text-sky-300">Generate Experiment Plan</span>. The live
            double-slit simulation below stays interactive at all times.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Status badge & plan title */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {response.isDemoMode ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-0.5 text-[11px] font-semibold text-sky-200">
                  <Info className="h-3 w-3" />
                  Demo Mode Active · Cached Plan
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-0.5 text-[11px] font-semibold text-emerald-200">
                  <CheckCircle2 className="h-3 w-3" />
                  Live AI · {response.provider.toUpperCase()} · Zod Verified
                </span>
              )}
            </div>
            <h3 className="text-lg font-semibold leading-snug text-white">
              {response.plan.title}
            </h3>
          </div>

          {/* Non-blocking Demo Mode notice */}
          {response.notice && (
            <div className="flex items-start gap-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-xs leading-relaxed text-sky-100">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
              <span>{response.notice}</span>
            </div>
          )}

          {/* Prominent limitations banner */}
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/[0.08] px-4 py-3 text-xs leading-relaxed text-amber-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              <strong className="font-semibold text-amber-200">Simulation Limitations:</strong>{" "}
              All results represent an{" "}
              <strong className="font-semibold text-amber-200">
                idealized far-field, small-angle simulation
              </strong>{" "}
              of Young&apos;s double-slit interference and are{" "}
              <strong className="font-semibold text-amber-200">
                not a physical laboratory measurement
              </strong>
              . Single-slit diffraction envelopes, finite slit width, and noise are excluded.
            </span>
          </div>

          {/* Concept & Objective cards */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-[#081020] p-4">
              <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                <BookOpen className="h-3.5 w-3.5" />
                Core Concept
              </div>
              <p className="text-sm leading-relaxed text-slate-300">{response.plan.concept}</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#081020] p-4">
              <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-teal-300">
                <Target className="h-3.5 w-3.5" />
                Objective
              </div>
              <p className="text-sm leading-relaxed text-slate-300">{response.plan.objective}</p>
            </div>
          </div>

          {/* Governing Equation card (KaTeX) */}
          <div className="rounded-xl border border-sky-500/30 bg-gradient-to-br from-sky-500/[0.09] via-[#0B1930] to-indigo-500/[0.07] px-5 py-4 text-center">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-300">
              Governing Equation
            </p>
            <div className="text-lg sm:text-xl">
              <MathFormula latex={response.plan.governing_equation} displayMode />
            </div>
          </div>

          {/* Variables 3-column grid */}
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-slate-800 border-t-2 border-t-sky-400 bg-[#081020] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                Independent Variable
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                {response.plan.variables.independent}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 border-t-2 border-t-teal-400 bg-[#081020] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-300">
                Dependent Variable
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                {response.plan.variables.dependent}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 border-t-2 border-t-slate-400 bg-[#081020] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Controlled Variables
              </p>
              <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-slate-300">
                {response.plan.variables.controlled.map((item, idx) => (
                  <li key={`${item}-${idx}`} className="flex gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-500" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Structured accordions */}
          <div className="space-y-2.5">
            <PlanAccordion
              title="Step-by-Step Procedure"
              icon={<ListChecks className="h-4 w-4" />}
              count={response.plan.procedure.length}
              defaultOpen
            >
              <ol className="space-y-2.5 text-sm leading-relaxed text-slate-300">
                {response.plan.procedure.map((step, idx) => (
                  <li key={`${step}-${idx}`} className="flex gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-sky-500/40 bg-sky-500/15 font-mono text-[11px] font-semibold text-sky-300">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </PlanAccordion>

            <div className="grid gap-2.5 md:grid-cols-2">
              <PlanAccordion
                title="Apparatus List"
                icon={<Wrench className="h-4 w-4" />}
                count={response.plan.apparatus.length}
                defaultOpen
              >
                <ul className="space-y-2 text-sm text-slate-300">
                  {response.plan.apparatus.map((item, idx) => (
                    <li key={`${item}-${idx}`} className="flex gap-2.5">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </PlanAccordion>

              <PlanAccordion
                title="Expected Observations (Qualitative)"
                icon={<Microscope className="h-4 w-4" />}
                count={response.plan.expected_observations.length}
                defaultOpen
              >
                <ul className="space-y-2 text-sm text-slate-300">
                  {response.plan.expected_observations.map((item, idx) => (
                    <li key={`${item}-${idx}`} className="flex gap-2.5">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </PlanAccordion>
            </div>

            <PlanAccordion
              title="Model Assumptions"
              icon={<AlertTriangle className="h-4 w-4" />}
              count={response.plan.assumptions.length}
            >
              <ul className="space-y-1.5 text-sm text-slate-300">
                {response.plan.assumptions.map((item, idx) => (
                  <li key={`${item}-${idx}`} className="flex gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </PlanAccordion>

            <PlanAccordion
              title="Submitted Research Question"
              icon={<BookOpen className="h-4 w-4" />}
            >
              <p className="text-sm italic leading-relaxed text-slate-300">
                &ldquo;{response.userPrompt}&rdquo;
              </p>
            </PlanAccordion>
          </div>
        </div>
      )}
    </section>
  );
}
