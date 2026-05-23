# Codex Prompt — 00_START_HERE/Document_Priority_and_Source_of_Truth.md

## Codex Prompt

You are Codex working in the bulkIMG repository. Build the full production-grade product described here, not a throwaway script, prototype or simplified interim path. Preserve package ownership, typed contracts, database migrations, worker state machines, provider boundaries and verification gates. Never mark work complete until lint, typecheck, unit tests, relevant integration tests and relevant Playwright flows pass. Do not introduce broad helper buckets, duplicate core models, renderer secret access or provider-specific coupling in UI code.

### Task
Implement the `Document Priority and Source of Truth` area for bulkIMG.

### Scope
Implement the requirements in `00_START_HERE/Document_Priority_and_Source_of_Truth.md`.

### Required implementation behavior
- Use canonical models from `packages/domain`.
- Persist state through repositories in `packages/db`.
- Route generation through `packages/providers` and `packages/workers`.
- Never mutate prompts unless an explicit user-enabled transform is recorded.
- Never expose raw API keys to renderer state, logs or exported manifests.
- Every generated candidate must be verified after file write before success.
- Every terminal run must write a manifest.
- Every user-facing operation must have actionable error states.

### Expected files/packages
Files and packages referenced by `00_START_HERE/Document_Priority_and_Source_of_Truth.md`.

### Verification
Run:
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- affected contract tests
- affected integration tests
- affected Playwright tests

Also add or update documentation and fixtures for the area.
