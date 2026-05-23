# UX Flows

## Purpose
This document defines the final production requirements for **UX Flows** in bulkIMG.

## Context

bulkIMG is a production-grade AI game asset production platform. It is not a simple image loop. It is a full workflow product for importing structured prompt files, validating data, comparing image generators side-by-side with the same prompt, selecting winners, running controlled batches, reviewing generated candidates, applying automated image quality checks, versioning approved assets, tracking cost and provenance, and exporting engine-ready assets.

Core product pillars:
1. Import intelligence: drag/drop CSV/JSON/Sheets, column mapping, validation, preview, duplicate detection, filename normalization and source snapshots.
2. Multi-provider generation: Gemini/Imagen, OpenAI Images, Stability, Replicate/HTTP providers and future plugin providers behind one strict contract.
3. Same-prompt comparison: one image from each selected provider for the exact same prompt, side-by-side review, winner selection and category/provider learning.
4. Durable job execution: database-backed queue, pause, resume, cancel, retry failed, retry selected, stop-after-error thresholds, crash recovery and run manifests.
5. Visual review: fast gallery, filters, thumbnails, approve/reject/favorite/needs-edit, regenerate selected, compare versions and promote to final.
6. Image QA: verify file exists, image decodes, dimensions match, alpha/transparent background when configured, object is not empty, output is not corrupt, duplicates are detected and file metadata is saved.
7. Export pipeline: Unity, Godot, Unreal, Phaser, web folders, spritesheet/atlas JSON, trim/pad/resize/compress, approved-only default and export manifest.
8. Security: OS credential vault, renderer isolation, no secret logging, local API disabled by default, redacted diagnostics and explicit provider terms.
9. Provenance: every final asset traces to source row, prompt, provider, model, run, job, attempt, QA result, review decision and export package.
10. Local-first ownership: project workspace, SQLite database and artifacts live on the user machine.


## Requirements
- Preserve local-first ownership and complete provenance.
- Use exact source prompts unless the user explicitly enables and records a transform.
- Keep provider adapters behind the shared contract.
- Persist run, job, attempt, candidate, QA, review and export state.
- Surface failures as actionable user states.
- Verify outputs before presenting success.
- Support the same-prompt provider comparison workflow wherever relevant.
- Maintain cost, rate-limit and stop-condition visibility.
- Keep secrets out of renderer, logs and exported artifacts.

## Implementation notes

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


## Acceptance gates
- The area is covered by automated tests.
- User-facing states are represented in UI and docs.
- Data changes have migrations and fixtures.
- Logs are structured and redacted.
- Run history and manifests remain consistent.

## Design-specific requirements
- Clear comparison grids.
- Dense but readable production UI.
- Fast filters and keyboard-friendly gallery.
- Status chips for pending/running/success/failed/approved/rejected/needs-review.
- Accessibility target: WCAG 2.2 AA for core workflows.

---

## Codex Prompt

You are Codex working in the bulkIMG repository. Build the full production-grade product described here, not a throwaway script, prototype or simplified interim path. Preserve package ownership, typed contracts, database migrations, worker state machines, provider boundaries and verification gates. Never mark work complete until lint, typecheck, unit tests, relevant integration tests and relevant Playwright flows pass. Do not introduce broad helper buckets, duplicate core models, renderer secret access or provider-specific coupling in UI code.

### Task
Implement the `UX Flows` area for bulkIMG.

### Scope
Implement and verify the UX Flows area according to this document.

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
Relevant files for `03_Design/UX_Flows.md` and associated product packages.

### Verification
Run:
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- affected contract tests
- affected integration tests
- affected Playwright tests

Also add or update documentation and fixtures for the area.

## Flow: Compare Providers before full batch
1. User imports CSV.
2. App validates rows.
3. User clicks “Compare Providers on This Batch”.
4. User selects providers.
5. User selects sample mode.
6. App confirms projected image count and exact prompt passthrough.
7. App generates one result per provider per sample.
8. User compares results side by side.
9. User selects winner.
10. User applies winner to full batch.
11. Batch generation uses selected provider strategy.


---

# Final CSV-to-Export UX Flow

```text
Home
-> Import CSV
-> Validate CSV
-> Show CSV preview and blockers
-> Recommend Provider Test Bench
-> Select representative prompts
-> Select providers
-> Generate one image per provider per prompt
-> Compare side by side
-> Choose winners
-> Build provider rules
-> Show batch cost/time/provider summary
-> Start controlled batch
-> Pause/resume/retry/cancel as needed
-> Review gallery
-> Approve/reject/regenerate/version
-> Export approved assets only
-> Store run history and provenance
```

## Provider Test Bench UX Contract

The provider test must be visually led by images, not tables. The primary action per provider card is `Choose`. Secondary actions sit behind an overflow menu. Prompt, provider, generation time, cost and QA flags must be available, but not visually dominant.

## Review UX Contract

Review must support large previews, keyboard shortcuts, selected asset inspector, QA badges, version history and fast approve/reject/regenerate actions.
