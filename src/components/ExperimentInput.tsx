"use client";

import { AlertCircle, Loader2, Sparkles, Wand2 } from "lucide-react";
import type { KeyboardEvent } from "react";

import { EXAMPLE_PROMPTS, MAX_PROMPT_LENGTH } from "@/lib/schema";

interface ExperimentInputProps {
  prompt: string;
  validationError: string | null;
  apiError: string | null;
  isLoading: boolean;
  onPromptChange: (value: string) => void;
  onSelectExample: (examplePrompt: string) => void;
  onSubmit: () => void;
}

export function ExperimentInput({
  prompt,
  validationError,
  apiError,
  isLoading,
  onPromptChange,
  onSelectExample,
  onSubmit,
}: ExperimentInputProps) {
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter" && !isLoading) {
      event.preventDefault();
      onSubmit();
    }
  };

  return (
    <section
      id="section-input"
      className="rounded-2xl border border-slate-800/90 bg-[#0B1426]/90 p-5 shadow-lg shadow-black/20 sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-400">
            Step 01 · Research Objective
          </p>
          <h2 className="mt-0.5 text-xl font-semibold tracking-tight text-white">
            Experiment Input
          </h2>
        </div>
        <span className="font-mono text-[11px] text-slate-400">
          {prompt.trim().length} / {MAX_PROMPT_LENGTH} chars
        </span>
      </div>

      <div className="space-y-4">
        <div>
          <label
            htmlFor="research-prompt"
            className="mb-2 block text-xs font-medium text-slate-300"
          >
            Describe your physics research question or learning objective
          </label>
          <textarea
            id="research-prompt"
            rows={4}
            value={prompt}
            maxLength={MAX_PROMPT_LENGTH}
            onChange={(e) => onPromptChange(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            placeholder="Example: How does increasing slit separation affect interference fringe spacing on a distant screen in Young's double-slit experiment?"
            className="w-full resize-y rounded-xl border border-slate-700/80 bg-[#070E1C] px-4 py-3 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500/25 disabled:opacity-60"
          />
        </div>

        {/* Quick-start example prompt chips */}
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            <Wand2 className="h-3.5 w-3.5 text-sky-400" />
            Quick-start examples
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            {EXAMPLE_PROMPTS.map((item) => {
              const isSelected = prompt.trim() === item.prompt.trim();
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={isLoading}
                  onClick={() => onSelectExample(item.prompt)}
                  className={`group rounded-xl border px-3.5 py-2.5 text-left transition disabled:opacity-50 ${
                    isSelected
                      ? "border-sky-400/70 bg-sky-500/15 text-sky-100"
                      : "border-slate-800 bg-[#070E1C]/80 text-slate-300 hover:border-sky-500/45 hover:bg-slate-800/70 hover:text-white"
                  }`}
                >
                  <p className="text-xs font-semibold">{item.label}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-400 group-hover:text-sky-300/90">
                    {item.shortHint}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Validation or API alerts */}
        {validationError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>{validationError}</span>
          </div>
        )}

        {apiError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs leading-relaxed text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>
              {apiError} You can continue interacting freely with the live simulation below.
            </span>
          </div>
        )}

        {/* Primary submit bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={onSubmit}
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-sky-900/40 transition hover:from-sky-400 hover:to-blue-500 focus:outline-none focus:ring-2 focus:ring-sky-400/60 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating Experiment Plan...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Generate Experiment Plan
              </>
            )}
          </button>

          <p className="text-[11px] text-slate-500">
            Press <kbd className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">Ctrl</kbd> +{" "}
            <kbd className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">Enter</kbd> to generate
          </p>
        </div>
      </div>
    </section>
  );
}
