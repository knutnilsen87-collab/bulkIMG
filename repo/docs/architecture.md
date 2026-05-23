# Architecture

bulkIMG is split by ownership boundary:

- `packages/domain`: canonical models, state machines, CSV import, prompt exactness and decisions
- `packages/db`: repository interface and local in-memory implementation used by tests and UI demo
- `packages/providers`: provider contract, mock provider and live adapter boundaries
- `packages/workers`: compare and batch orchestration
- `packages/image-qa`: file verification and PNG metadata checks
- `packages/exporters`: approved-only export packaging and manifests
- `packages/credentials`: vault interface with redacted secret handling
- `packages/observability`: structured logs and manifest helpers
- `apps/desktop`: React/Vite desktop surface for the production workflow

Non-negotiable invariants:

- exact CSV prompt passthrough by default
- provider adapters never write persistence or UI state
- raw credentials never enter renderer state
- a generated file is not successful until verification passes
- exports default to approved assets only
