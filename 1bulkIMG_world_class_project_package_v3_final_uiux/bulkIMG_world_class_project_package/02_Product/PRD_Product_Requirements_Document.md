# Product Requirements Document

## Product definition
bulkIMG is a local-first desktop platform for professional AI game asset production. It imports structured prompt files, validates input, generates candidates through multiple providers, compares outputs, supports human review, verifies image files, versions approvals and exports game-ready packages.

## In scope
- project workspace creation
- CSV/JSON import and validation
- drag/drop source input
- destination-folder selection
- provider credential setup and testing
- provider capability registry
- multiple image generators
- same-prompt comparison mode
- one image per selected provider per prompt
- visual winner selection
- provider scorecards by category/style
- batch generation with pause/resume/cancel/retry
- gallery review and filtering
- image QA and duplicate detection
- approved asset versioning
- export to Unity, Godot, Unreal, Phaser, web and spritesheets
- local run history, manifests and provenance
- secure credential storage
- optional local automation API

## Out of scope
- cloud SaaS as required runtime
- social sharing platform
- built-in marketplace payments
- training custom image models inside the app
- secret storage in project files
- silent prompt rewriting
- legal guarantee of generated asset rights

## Primary workflows
1. Create/open workspace.
2. Import and validate source prompts.
3. Configure providers.
4. Run comparison sample across providers.
5. Pick winners and provider strategy.
6. Run controlled production batch.
7. Review and QA candidates.
8. Promote approved versions.
9. Export to target engine/profile.
10. Inspect run manifest and history.

## Release criteria
The product is releasable only when these workflows pass end-to-end with mock providers and at least one live-provider smoke path can be run behind protected credentials.

---

## Codex Prompt

You are Codex working in the bulkIMG repository. Build the full production-grade product described here, not a throwaway script, prototype or simplified interim path. Preserve package ownership, typed contracts, database migrations, worker state machines, provider boundaries and verification gates. Never mark work complete until lint, typecheck, unit tests, relevant integration tests and relevant Playwright flows pass. Do not introduce broad helper buckets, duplicate core models, renderer secret access or provider-specific coupling in UI code.

### Task
Implement the `Product Requirements Document` area for bulkIMG.

### Scope
Implement all product behavior in domain services, UI routes, worker services and exporters.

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
`apps/desktop`, `packages/domain`, `packages/workers`, `packages/providers`, `packages/exporters`

### Verification
Run:
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- affected contract tests
- affected integration tests
- affected Playwright tests

Also add or update documentation and fixtures for the area.

## Core feature: Compare Providers on This Batch
After CSV import, bulkIMG must support a first-class “Compare Providers on This Batch” workflow. The workflow sends one or more exact prompts from the current CSV to two or more selected image generators, creates one image from each provider, shows the results side by side, and lets the user choose the best provider strategy before running the full batch.

This feature is required because provider quality is batch-dependent. The product must help the user choose based on visible evidence from the current CSV, not assumptions.

Required behavior:
- exact CSV prompt passthrough by default
- at least two providers required
- one image per provider per sampled prompt
- side-by-side provider cards
- provider failure cards preserved
- prompt-level, category-level and batch-level winner decisions
- apply winner as active provider strategy for full batch
- persistent comparison history and reopenable sessions
