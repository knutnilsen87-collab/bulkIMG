# Design System

## Purpose
This document defines the final production requirements for **Design System** in bulkIMG.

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
Implement the `Design System` area for bulkIMG.

### Scope
Implement and verify the Design System area according to this document.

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
Relevant files for `03_Design/Design_System.md` and associated product packages.

### Verification
Run:
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- affected contract tests
- affected integration tests
- affected Playwright tests

Also add or update documentation and fixtures for the area.


---

# Dark Studio Minimal Design Direction

bulkIMG uses a dark, neutral studio interface where the images are the hero and UI chrome recedes.

## Color tokens

```css
:root {
  --bg-app: #0E0F11;
  --bg-panel: #14161A;
  --bg-card: #191B20;
  --bg-card-hover: #1E2128;
  --bg-elevated: #20232A;
  --bg-image-well: #101114;

  --border-subtle: #2A2E36;
  --border-strong: #3A404B;

  --text-primary: #F2F3F5;
  --text-secondary: #A6ABB4;
  --text-muted: #6F7682;

  --accent: #8B9CFF;
  --accent-hover: #A5B2FF;
  --accent-soft: rgba(139, 156, 255, 0.14);

  --success: #58C88A;
  --warning: #E6B450;
  --danger: #FF6B6B;
  --info: #6EA8FF;
}
```

Accent is reserved for selected images, primary actions, active tabs, focus rings and recommended next actions. Status colors appear as small chips only.

## Layout

The desktop product uses a stable three-panel layout:

```text
Sidebar | Main Workspace | Inspector
```

Workspace owns the active task. Inspector owns selected-item details. Sidebar owns navigation and should remain quiet.

## Preview principle

Image preview surfaces must support:

```text
Grid
Focus
Compare
Inspect
Checkerboard
Dark background
Light background
Custom/game UI background
Safe area
Silhouette mode
Zoom and pan
```

## Accessibility

The UI must support keyboard review, visible focus, WCAG AA contrast, labels for image cards, status text that does not rely on color alone, and reduced-motion behavior.
