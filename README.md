
# LabGPT | Virtual Physics Experiment Designer

🚀 **Live Website:** [https://labgpt05.vercel.app/](https://labgpt05.vercel.app/)

LabGPT is an AI-powered virtual physics experiment designer built with Next.js, React, and TypeScript. It helps users transform physics research questions into structured experimental plans and interactive simulations.

The current MVP focuses on **Young's Double-Slit Interference**.

LabGPT maintains a separation between **AI-generated conceptual guidance** and **deterministic physics computation**:

- **AI Experiment Planner:** `src/app/api/plan/route.ts` interprets the user's objective, keeps LLM API keys exclusively on the server using `process.env`, validates responses with Zod, and automatically falls back to curated Demo Mode plans if no API key is configured or an upstream call fails.
- **Physics Simulation Engine:** `src/lib/physics.ts` handles SI-unit conversions, physical range validation, cosine-squared intensity distribution (`I(y)/I₀ = cos²(πdy/λL)`), fringe spacing (`Δy ≈ λL/d`), and Dan Bruton visible-spectrum RGB mappings locally in TypeScript.
- **Interactive Simulation:** Users can adjust experimental parameters through sliders without clearing the displayed experiment plan or triggering another AI API request.

---

## 🌐 Live Demo

Experience LabGPT directly in your browser:

**[Open LabGPT – Virtual Physics Experiment Designer](https://labgpt05.vercel.app/)**

No local installation is required to access the deployed website.

---

## 📁 Project Structure

```text
LabGPT/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   └── plan/
│   │   │       └── route.ts
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── LabWorkspace.tsx
│   │   ├── SidebarControls.tsx
│   │   ├── ExperimentInput.tsx
│   │   ├── ExperimentPlanView.tsx
│   │   ├── SimulationSection.tsx
│   │   └── MathFormula.tsx
│   └── lib/
│       ├── physics.ts
│       ├── schema.ts
│       └── demoPlans.ts
├── tests/
│   └── physics.test.mts
├── legacy-streamlit/
├── .env.example
├── .gitignore
└── package.json
```

---

## 💻 Local Development

To run LabGPT locally, make sure Node.js is installed.

### 1. Clone the repository

```bash
git clone https://github.com/mtalha05-phy/LabGPT.git
```

### 2. Open the project directory

```bash
cd LabGPT
```

### 3. Install dependencies

```bash
npm install
```

### 4. Start the development server

```bash
npm run dev
```

Open **http://localhost:3000** in your browser.

---

## 🤖 Optional Live AI Configuration

Create a `.env.local` file in the root directory and configure either API key:

```env
OPENAI_API_KEY=your_key_here
# or
GEMINI_API_KEY=your_key_here
```

**Important:** Never expose API keys using `NEXT_PUBLIC_` variables or commit `.env.local` to GitHub.

If neither key is configured, LabGPT runs in **Demo Mode** with curated plans while the physics simulations remain locally calculated.

---

## 🧪 Quality Checks

Run the following commands to check the project:

```bash
npm run test:physics
npm run typecheck
npm run lint
npm run build
```

---

## 🚀 Deployment on Vercel

LabGPT is deployed using Vercel.

To deploy your own instance:

1. Push the project repository to GitHub.
2. Import the repository into [Vercel](https://vercel.com/).
3. Vercel automatically detects the Next.js framework.
4. Optionally configure `OPENAI_API_KEY` or `GEMINI_API_KEY` under **Project Settings → Environment Variables**, according to the backend configuration.
5. Click **Deploy**.

### Live Deployment

🌐 **[https://labgpt05.vercel.app/](https://labgpt05.vercel.app/)**

---

## 🛠️ Technology Stack

- **Frontend:** Next.js, React, TypeScript
- **Styling:** Tailwind CSS
- **Validation:** Zod
- **Mathematics:** KaTeX
- **Visualization:** Recharts and HTML Canvas
- **AI Integration:** Server-side LLM API integration
- **Deployment:** Vercel
- **Version Control:** Git and GitHub

---

## 🎯 Project Vision

LabGPT aims to make physics experimentation more accessible by combining AI-assisted experimental planning with deterministic physics calculations and interactive visualizations.

The goal is to help students and researchers explore physics concepts, understand experimental parameters, and investigate predicted physical behaviour through an accessible virtual laboratory.

---

**Developed as a collaborative hackathon project.**
