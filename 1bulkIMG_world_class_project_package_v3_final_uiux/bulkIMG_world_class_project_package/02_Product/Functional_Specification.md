# Functional Specification

## Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-001 | Drag/drop CSV or choose file. | P0 |
| FR-002 | Validate `filename` and `prompt` columns. | P0 |
| FR-003 | Preview rows with errors, warnings and filters. | P0 |
| FR-004 | Choose writable output destination. | P0 |
| FR-005 | Store provider credentials in OS vault. | P0 |
| FR-006 | Probe provider credentials and capabilities. | P0 |
| FR-007 | Select multiple providers for comparison. | P0 |
| FR-008 | Send exact same prompt to each selected provider. | P0 |
| FR-009 | Display one terminal result card per provider. | P0 |
| FR-010 | Persist winner decision. | P0 |
| FR-011 | Compute provider scorecards by category/style. | P1 |
| FR-012 | Start production run from selected strategy. | P0 |
| FR-013 | Pause, resume, cancel and retry jobs. | P0 |
| FR-014 | Verify generated files before success. | P0 |
| FR-015 | Run image QA checks. | P0 |
| FR-016 | Approve, reject, favorite, needs-edit and regenerate. | P0 |
| FR-017 | Promote approved candidates to versioned final assets. | P0 |
| FR-018 | Export approved assets with manifest. | P0 |
| FR-019 | Redact secrets from logs and diagnostics. | P0 |
| FR-020 | Recover safely after app restart. | P0 |

## State model
Major states: no_project, project_ready, import_invalid, import_ready, provider_setup_required, preflight_ready, comparing, comparison_review, generating, paused, review_ready, export_ready, complete, failed_with_actions.

## Prompt rule
Prompt text from the source row is authoritative. The app must not add style prefix, negative prompt or hidden instructions unless the user explicitly enables a named prompt transform and the transform is stored in provenance.

---

## Codex Prompt

You are Codex working in the bulkIMG repository. Build the full production-grade product described here, not a throwaway script, prototype or simplified interim path. Preserve package ownership, typed contracts, database migrations, worker state machines, provider boundaries and verification gates. Never mark work complete until lint, typecheck, unit tests, relevant integration tests and relevant Playwright flows pass. Do not introduce broad helper buckets, duplicate core models, renderer secret access or provider-specific coupling in UI code.

### Task
Implement the `Functional Specification` area for bulkIMG.

### Scope
Implement requirements as services, UI flows and tests.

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
`packages/domain/src/requirements`, `apps/desktop/src/features`, `tests/e2e`

### Verification
Run:
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- affected contract tests
- affected integration tests
- affected Playwright tests

Also add or update documentation and fixtures for the area.

## Provider comparison requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-COMP-001 | After CSV validation, offer “Compare Providers on This Batch”. | P0 |
| FR-COMP-002 | Require at least two providers before comparison can start. | P0 |
| FR-COMP-003 | Support first prompt, random N, selected rows, one per category and stratified sampling. | P0 |
| FR-COMP-004 | Send the exact CSV prompt to every selected provider by default. | P0 |
| FR-COMP-005 | Generate exactly one image per provider per sampled prompt. | P0 |
| FR-COMP-006 | Display provider results side by side in prompt groups. | P0 |
| FR-COMP-007 | Preserve failed provider cards while showing successful providers. | P0 |
| FR-COMP-008 | Persist compare runs, compare results and winner decisions. | P0 |
| FR-COMP-009 | Let user apply prompt/category/batch winner as active provider strategy. | P0 |
| FR-COMP-010 | Reopen comparison sessions from history. | P1 |
| FR-COMP-011 | Retry failed provider comparison results only. | P0 |
| FR-COMP-012 | Block hidden prompt augmentation in exact compare mode. | P0 |
