---
name: book-reader-next
description: Execute exactly the next incomplete phase of the BookReader Ionic React + Capacitor project, with inspection, implementation, tests and a phase handoff.
---

# BookReader Next Phase

1. Read `AGENTS.md`, `GEMINI.md`, `START_HERE.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/TECHNICAL_ARCHITECTURE.md` and `workflow/STATE.md`.
2. Inspect the actual repository and environment. Check free disk space, Node/package manager, current Git status, package files, Capacitor config, Android folder and available test scripts.
3. Determine the first phase not marked complete in `workflow/STATE.md`. If the state file conflicts with the actual repository, audit and reconcile; do not blindly trust the state file.
4. Read that phase's skill file under `.agents/skills/book-reader-phase-XX/SKILL.md`.
5. Before changes, report objective, planned file changes, risks and acceptance criteria.
6. Execute only that phase. Never execute a second phase in the same invocation.
7. Run relevant checks. Do not fabricate test results. If a check cannot run, state why.
8. Update `workflow/STATE.md` with evidence and remaining issues.
9. Stop and report:
   - what changed
   - files created/modified
   - commands actually run and results
   - known limitations
   - next phase
   - next command: `/book-reader-next`

Do not commit, push, publish, upload, sign, create paid resources or modify external accounts without explicit user approval.
