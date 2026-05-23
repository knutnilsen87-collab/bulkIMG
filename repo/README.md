# bulkIMG / AURORA Asset Studio

Local-first desktop implementation for CSV-driven AI game asset production.

The implemented product line covers:

- workspace and CSV import validation
- provider credential and capability preflight
- exact-prompt provider comparison on the current CSV batch
- durable compare and batch state machines
- verified artifact writing and image QA
- review decisions, version promotion and approved-only export
- redacted observability and status-bundle governed delivery

Run:

```bash
corepack enable
corepack prepare pnpm@9.15.4 --activate
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm dev
```

On Windows, double-click `..\START_bulkIMG.cmd` from the project root to start the app.

API smoke tests:

```bash
corepack pnpm smoke:apis
```

The smoke test checks these environment variables without printing secrets:

- ChatGPT/OpenAI: `OPENAI_API_KEY`, optional `OPENAI_MODEL`
- Gemini: `GEMINI_API_KEY` or `GOOGLE_API_KEY`, optional `GEMINI_MODEL`
- Grok/xAI: `XAI_API_KEY` or `GROK_API_KEY`, optional `XAI_MODEL`
