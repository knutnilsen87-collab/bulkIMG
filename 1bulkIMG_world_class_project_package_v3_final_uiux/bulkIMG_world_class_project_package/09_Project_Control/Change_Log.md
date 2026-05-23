# Change Log

## Purpose
This document defines the final production requirements for **Change Log** in bulkIMG.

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

---

## Codex Prompt

You are Codex working in the bulkIMG repository. Build the full production-grade product described here, not a throwaway script, prototype or simplified interim path. Preserve package ownership, typed contracts, database migrations, worker state machines, provider boundaries and verification gates. Never mark work complete until lint, typecheck, unit tests, relevant integration tests and relevant Playwright flows pass. Do not introduce broad helper buckets, duplicate core models, renderer secret access or provider-specific coupling in UI code.

### Task
Implement the `Change Log` area for bulkIMG.

### Scope
Implement and verify the Change Log area according to this document.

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
Relevant files for `09_Project_Control/Change_Log.md` and associated product packages.

### Verification
Run:
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- affected contract tests
- affected integration tests
- affected Playwright tests

Also add or update documentation and fixtures for the area.

## 2026-05-23 — Added Compare Providers on This Batch
Added a full production specification for testing current CSV prompts across multiple image generators before full batch generation. The update includes exact CSV prompt passthrough rules, provider comparison gallery, provider strategy application, persistence objects, SQL schema additions, state machine, test plan and Codex implementation prompt.


---

# 2026-05-23 — Final UI/UX Studio Specification Integrated

## Change
Integrated the complete AURORA Asset Studio UI/UX specification into the production package.

## Added
- Final dark studio UI direction
- Three-panel desktop layout
- Full CSV-to-export workflow
- Provider Test Bench as a primary product experience
- Visual-first side-by-side provider comparison
- Image preview modes: Grid, Focus, Compare, Inspect
- Checkerboard, dark, light, custom/game UI preview backgrounds
- Safe area and silhouette review tools
- Batch queue UX
- Review gallery UX
- Regeneration and versioning UX
- Approved-only export UX
- Empty/loading/error states
- Accessibility and keyboard-review requirements
- Complete UI/UX Codex implementation prompt

## Cleanup
Removed added-document language that framed the UI as a reduced version or interim build path. The design documentation now describes the end product only.
