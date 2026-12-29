# BookReader Project Context

Read `AGENTS.md`, `START_HERE.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/TECHNICAL_ARCHITECTURE.md` and `workflow/STATE.md` before implementation.

Product: offline-first Android PDF book reader with a realistic reading experience.

Stack direction: Ionic React + TypeScript + Vite + Capacitor. Build Android AAB in cloud CI to minimize local disk use.

MVP priority: reliable local PDF import and rendering, smooth navigation, stable reading progress, good accessibility and performance. Realistic page curl is important but must not compromise readability, battery life or stability.

Use one-phase-at-a-time execution. Never skip QA or publish without explicit approval.
