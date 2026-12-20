<<<<<<< HEAD
# LabGPT | Virtual Physics Experiment Designer

Modern, Vercel-ready Next.js (App Router) web application for the MVP experiment: **Young's Double-Slit Interference**.

LabGPT enforces a strict separation between **AI-generated conceptual guidance** and **verified deterministic physics computation**:
- **`src/app/api/plan/route.ts`** (Next.js serverless API route) interprets the user's objective, keeps any LLM API key exclusively on the server via `process.env`, validates responses strictly with **Zod**, and falls back automatically to curated **Demo Mode** plans if no key is configured or an upstream call fails.
- **`src/lib/physics.ts`** executes all SI-unit conversions, physical range validation, cosine-squared intensity distribution (`I(y)/I₀ = cos²(πdy/λL)`), fringe spacing (`Δy ≈ λL/d`), and Dan Bruton visible-spectrum RGB mappings locally in TypeScript.
- Moving any slider never clears the displayed experiment plan and never re-triggers the AI API.

---

## Project Structure

```text
├── src/
│   ├── app/
│   │   ├── api/plan/route.ts        # Serverless LLM planner + Zod validation + Demo fallback
│   │   ├── globals.css              # Dark scientific Tailwind v4 styles + KaTeX + custom sliders
│   │   ├── layout.tsx               # App Router root layout & fonts
│   │   └── page.tsx                 # Entry page
│   ├── components/
│   │   ├── LabWorkspace.tsx         # State orchestration, header, tabs, responsive layout
│   │   ├── SidebarControls.tsx      # Collapsible left sidebar with validated sliders & reset
│   │   ├── ExperimentInput.tsx      # Prompt textarea, example chips, validation & submit button
│   │   ├── ExperimentPlanView.tsx   # Structured cards, KaTeX equation, accordions, Demo badge
│   │   ├── SimulationSection.tsx    # Metric cards, Recharts graph, 2D Canvas strip, explanation
│   │   └── MathFormula.tsx          # KaTeX renderer component
│   └── lib/
│       ├── physics.ts               # Deterministic double-slit simulation engine
│       ├── schema.ts                # Shared Zod schemas & example prompts
│       └── demoPlans.ts             # Curated Demo Mode plans & topic router
├── tests/physics.test.mts           # Node test suite for physics engine, Zod & demo routing
├── legacy-streamlit/                # Archived earlier Python/Streamlit MVP
├── .env.example                     # Optional server-side LLM API key template
├── .gitignore                       # Ignores .env.local, .next, node_modules, .venv, etc.
└── package.json
```

---

## Local Development

```bash
npm install
npm run dev
```

Open **http://localhost:3000** in Chrome.

### Optional Live AI Configuration

Copy `.env.example` to `.env.local` and set **either** key (never use `NEXT_PUBLIC_`):

```env
OPENAI_API_KEY=your_key_here
# or
GEMINI_API_KEY=your_key_here
```

If neither key is set, LabGPT runs smoothly in **Demo Mode** with realistic cached plans while all physics simulations remain live and exact.

---

## Quality Checks

```bash
npm run test:physics
npm run typecheck
npm run lint
npm run build
```

---

## Deploy on Vercel

1. Push this repository to GitHub (`.gitignore` excludes `.env.local`, `node_modules`, and `.next`).
2. Import the repository in **Vercel** — framework preset is auto-detected as **Next.js** with zero extra configuration.
3. *(Optional)* Add `OPENAI_API_KEY` or `GEMINI_API_KEY` under **Project Settings → Environment Variables**.
4. Click **Deploy**.
=======
# LabGPT
LabGPT is an AI-powered virtual physics experiment designer. A user will enter a physics experiment objective, and our AI will generate an experimental plan, including theory, apparatus, variables, equations, and procedures. Then, a physics simulation engine will calculate and visualize the expected results.
>>>>>>> a9924000d56771d3791c0812e2960c7a96c7866c
