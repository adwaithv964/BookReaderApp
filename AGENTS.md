# Agent Instructions — BookReader

Follow the skill workflow in `.agents/skills/`.

## Execution policy
1. At the beginning of every task, inspect the current repository, git status, package manager, installed dependencies, existing routes, Capacitor configuration and tests.
2. Never overwrite existing files or configuration without first explaining the conflict and proposing a safe merge.
3. Execute only the requested phase. `/book-reader-next` means exactly one next phase.
4. Before editing, state the phase objective, files likely to change, risks and acceptance criteria.
5. After editing, run available typecheck, lint, unit tests and production build. Add appropriate tests where missing.
6. Record actual command results in `workflow/STATE.md`.
7. Stop at the phase boundary and summarize changes, test evidence, known issues and the exact next command.
8. Never commit, push, publish, upload, sign, create cloud resources or spend money without explicit user approval.

## Engineering constraints
- TypeScript strict mode where practical.
- Keep components small and maintainable.
- Separate document access, rendering, page-turn presentation, library state and persistence.
- Use lazy page rendering and bounded caching; avoid decoding an entire large PDF into memory.
- Handle malformed, password-protected, encrypted, very large and unsupported PDFs gracefully.
- Preserve the source document. Never mutate imported originals.
- Provide loading, empty, error and permission-denied states.
- No fake functionality, placeholder success messages or unverified claims.
- Keep secrets out of source control. Use environment variables and GitHub Actions secrets where needed.
- Do not make medical claims about eye protection. Warm/sepia themes are comfort preferences, not guaranteed eye protection.
