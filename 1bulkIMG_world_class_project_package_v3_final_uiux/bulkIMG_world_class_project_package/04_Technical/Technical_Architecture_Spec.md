# Technical Architecture Specification

Implementation stack:
- pnpm monorepo
- Electron + Vite + React + TypeScript
- Electron main process as trusted boundary
- React renderer with no raw credential access
- SQLite with Drizzle ORM for local project state
- Filesystem artifact store for images, manifests and exports
- Zod for canonical schemas and runtime validation
- Node worker processes for generation, QA and export
- Sharp/pngjs for image inspection and transformations
- keytar for OS credential storage
- Vitest, Playwright and contract tests


## Architecture boundaries
- Renderer owns presentation only.
- Electron main owns trusted OS access.
- Domain package owns canonical models and rules.
- DB package owns persistence and migrations.
- Provider package owns API-specific adapters.
- Worker package owns execution orchestration.
- Image QA package owns image inspection.
- Exporter package owns engine-ready output.
- Credential package owns OS vault access.
- Observability package owns logs, manifests and metrics.

## Runtime flow
1. UI requests import through IPC.
2. Main process calls domain import service.
3. Import service snapshots and validates source file.
4. DB persists asset requests.
5. Preflight checks provider credentials, model capabilities, output path and run limits.
6. Worker queue creates jobs and append-only attempts.
7. Provider adapter generates candidate.
8. Artifact service writes file to temp path then final path.
9. Image verification extracts metadata and hash.
10. QA profile runs configured checks.
11. UI renders candidate in compare grid or gallery.
12. Review decision persists.
13. Exporter writes approved outputs and manifest.

## Non-negotiable technical invariants
- No raw API key crosses into renderer.
- No generation success without file verification.
- No final asset overwrite without new version.
- No provider-specific response object stored as canonical output without normalization.
- No job state mutation outside repository transaction.
- No run terminal state while non-terminal jobs remain.

---

## Codex Prompt

You are Codex working in the bulkIMG repository. Build the full production-grade product described here, not a throwaway script, prototype or simplified interim path. Preserve package ownership, typed contracts, database migrations, worker state machines, provider boundaries and verification gates. Never mark work complete until lint, typecheck, unit tests, relevant integration tests and relevant Playwright flows pass. Do not introduce broad helper buckets, duplicate core models, renderer secret access or provider-specific coupling in UI code.

### Task
Implement the `Technical Architecture Specification` area for bulkIMG.

### Scope
Build the monorepo architecture and enforce package boundaries.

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
`apps/desktop`, `packages/*`, `tests/*`

### Verification
Run:
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- affected contract tests
- affected integration tests
- affected Playwright tests

Also add or update documentation and fixtures for the area.
