# Definition of Done

## Global done rule
A feature is done only when implementation, verification, documentation and repo-health are complete.

## Required checks
- lint clean
- typecheck clean
- unit tests pass
- contract tests pass when contracts change
- integration tests pass for data/workers/providers
- Playwright tests pass for affected user flows
- docs updated
- no unresolved placeholders
- no secret leakage
- package boundaries preserved

## Product done rules
- Import done only when invalid files are blocked.
- Provider done only when credential handling is secure and redacted.
- Generation done only when file verification and DB state succeed.
- Compare done only when every selected provider has a terminal card.
- Review done only when decisions persist and filter correctly.
- QA done only when failures are visible and queryable.
- Export done only when manifest and output files validate.
- Run done only when all jobs are terminal and manifest is written.

---

## Codex Prompt

You are Codex working in the bulkIMG repository. Build the full production-grade product described here, not a throwaway script, prototype or simplified interim path. Preserve package ownership, typed contracts, database migrations, worker state machines, provider boundaries and verification gates. Never mark work complete until lint, typecheck, unit tests, relevant integration tests and relevant Playwright flows pass. Do not introduce broad helper buckets, duplicate core models, renderer secret access or provider-specific coupling in UI code.

### Task
Implement the `Definition of Done` area for bulkIMG.

### Scope
Implement CI gates and PR checklist enforcing this definition.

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
`.github`, `scripts`, `tests`

### Verification
Run:
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- affected contract tests
- affected integration tests
- affected Playwright tests

Also add or update documentation and fixtures for the area.
