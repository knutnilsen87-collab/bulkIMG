# Project Profile Card

- Project name: bulkIMG
- Codename: bulkIMG
- Project type: AI game asset production desktop platform
- Primary platform: Windows-first local-first desktop app
- Workspace root example: `F:\prosjekter(MAIN)\bulkIMG`
- Product stage: full production specification
- Target release: production-ready desktop application

## One-sentence description
bulkIMG turns source prompts into reviewed, verified, versioned and game-engine-ready AI assets while comparing multiple image generators with the same prompt.

## Core problem
Creators can generate images manually through provider websites, but they cannot reliably manage hundreds of prompts, compare providers, prevent waste, review outputs, preserve provenance, recover from failures and export directly to game projects.

## Core users
- indie game developers
- solo creators
- technical artists
- asset-pack producers
- small studios
- automation-oriented pipeline developers

## Differentiator
The core differentiator is same-prompt provider comparison: for each selected prompt, bulkIMG can request one image from each selected generator, show the results side-by-side, let the user pick a winner, and use those decisions to recommend providers by category/style for the full batch.

## Final product outcome
A polished app where import, compare, generate, review, QA, version and export are one connected workflow with auditability and cost control.

---

## Codex Prompt

You are Codex working in the bulkIMG repository. Build the full production-grade product described here, not a throwaway script, prototype or simplified interim path. Preserve package ownership, typed contracts, database migrations, worker state machines, provider boundaries and verification gates. Never mark work complete until lint, typecheck, unit tests, relevant integration tests and relevant Playwright flows pass. Do not introduce broad helper buckets, duplicate core models, renderer secret access or provider-specific coupling in UI code.

### Task
Implement the `Project Profile Card` area for bulkIMG.

### Scope
Create app identity, project creation, first-run onboarding and product constants.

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
`apps/desktop`, `packages/config`, `packages/domain`

### Verification
Run:
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- affected contract tests
- affected integration tests
- affected Playwright tests

Also add or update documentation and fixtures for the area.
