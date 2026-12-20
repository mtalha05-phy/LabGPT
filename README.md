# 🚀 LabGPT — AI-Powered Virtual Physics Experiment Designer

**Making Physics Experiments Easier to Understand, Design, and Explore.**

[![Live App](https://img.shields.io/badge/Live%20App-Streamlit-red?logo=streamlit)](https://labgpt.streamlit.app/)
[![Python](https://img.shields.io/badge/Python-3.x-blue?logo=python)](https://www.python.org/)
[![Status](https://img.shields.io/badge/Project-MVP%20Deployed-success)](https://labgpt.streamlit.app/)

🌐 **Live Application:** [https://labgpt.streamlit.app/](https://labgpt.streamlit.app/)

---

## 📌 About the Project

LabGPT is an AI-powered virtual physics experiment designer that aims to make physics experiments more accessible, interactive, and easier to understand.

Traditional physics experiments often require laboratory equipment, technical knowledge, and practical resources that may not be available to every student or learner.

LabGPT aims to address this challenge by providing a digital environment where users can explore physics experiments, modify experimental parameters, observe simulated results, and understand the scientific principles behind them.

The long-term vision is to combine Artificial Intelligence with established physics equations and computational simulations to transform natural-language scientific objectives into structured virtual experiments.

**In simple words, LabGPT aims to work as a virtual physics laboratory assistant, helping users understand, design, and explore experiments without depending entirely on physical laboratory facilities.**

## 🎯 Problem Statement

Learning physics involves more than memorising equations. Understanding physical phenomena requires experimentation, observation, and practical exploration.

However, learners often face challenges such as:

- Limited access to well-equipped physics laboratories.
- High costs of experimental instruments and equipment.
- Difficulty understanding complex physical phenomena through textbooks alone.
- Lack of structured guidance for designing experiments.
- Limited opportunities to explore how changing experimental conditions affects results.

**LabGPT aims to bridge the gap between theoretical physics and practical experimentation through interactive virtual simulations and future AI-assisted experiment design.**

## 💡 Current Solution and Features

The current MVP focuses on **Young's Double-Slit Interference Experiment**.

Users can:

- Explore the phenomenon of light interference.
- Adjust the wavelength of light.
- Change the separation between the two slits.
- Modify the distance between the slits and the observation screen.
- Calculate theoretical fringe spacing.
- Visualise the interference intensity pattern through a graph.
- Observe how changing experimental parameters affects the results.

### How It Works

1. **Input Parameters:** Users adjust the experimental variables.
2. **Physics Calculations:** The application applies established mathematical equations.
3. **Simulation:** The theoretical interference intensity distribution is calculated.
4. **Visualisation:** Results are displayed through an interactive graphical representation.
5. **Exploration:** Users modify parameters and compare the resulting patterns.

👉 **[Try LabGPT Live](https://labgpt.streamlit.app/)**

## 🔬 Physics Behind the Simulation

The current experiment is based on Young's Double-Slit Interference, where coherent light passing through two closely spaced slits produces alternating bright and dark interference fringes.

### 1. Fringe Spacing

The distance between consecutive bright fringes is:

$$
\beta = \frac{\lambda L}{d}
$$

Where:

- $\beta$ = Fringe spacing
- $\lambda$ = Wavelength of light
- $L$ = Distance between the slits and screen
- $d$ = Separation between the two slits

### 2. Interference Intensity

The idealised intensity distribution is:

$$
I(y) = I_0 \cos^2\left(\frac{\pi d y}{\lambda L}\right)
$$

Where:

- $I(y)$ = Intensity at position $y$
- $I_0$ = Maximum intensity
- $y$ = Position on the observation screen

**Note:** The current simulation uses an idealised two-slit interference model. It does not yet account for the single-slit diffraction envelope or real-world experimental imperfections.

## ⚙️ Technology Stack

| Technology | Purpose |
|---|---|
| Python | Core programming language |
| Streamlit | Interactive web application |
| NumPy | Numerical computations |
| Matplotlib | Scientific graph visualisation |
| GitHub | Version control and collaboration |
| AI / LLM APIs | Planned AI-assisted experiment design |

## 👥 Project Team

| Name | Role |
|---|---|
| Muhammad Talha | Mentor & Group Leader |
| Muhammad Fahad Khan | Team Member (Backend Deployment) |
| Muhammad Nadeem Anwar | Team Member (Fronted & Integration) |
| Nimrah | Team Member (PPT Slides) |

### Current Workflow

```text
User Input
    ↓
Physics Equations
    ↓
Numerical Calculations
    ↓
Interference Pattern
    ↓
Graphical Visualisation

