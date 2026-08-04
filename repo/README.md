# bulkIMG / AURORA Asset Studio

Local-first desktop implementation for CSV-driven AI game asset production.

The implemented product line covers:

- workspace and CSV import validation
- provider credential and capability preflight
- exact-prompt provider comparison on the current CSV batch
- user image upload with instruction-driven image-to-image editing through ChatGPT Images or Gemini
- durable compare and batch state machines
- verified artifact writing and image QA
- review decisions, version promotion and approved-only export
- direct Canva export with a PKCE-protected account connection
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

- ChatGPT/OpenAI: `OPENAI_API_KEY`, optional `OPENAI_IMAGE_MODEL`
- Gemini: `GEMINI_API_KEY` or `GOOGLE_API_KEY`, optional `GEMINI_IMAGE_MODEL`
- Grok/xAI: `XAI_API_KEY` or `GROK_API_KEY`, optional `XAI_MODEL`
- Leonardo AI: `LEONARDO_API_KEY`, optional `LEONARDO_MODEL_ID`
- Stability AI / Stable Diffusion: `STABILITY_API_KEY`, optional `STABILITY_MODEL`

## Canva export

1. Create a Canva Connect API integration in the Canva Developer Portal.
2. Enable the `asset:write` and `profile:read` scopes.
3. Register `http://127.0.0.1:5173/api/canva/oauth/callback` as an authorized redirect.
4. Copy `.env.example` to `.env` and set `CANVA_CLIENT_ID`, `CANVA_CLIENT_SECRET`, and the same `CANVA_REDIRECT_URI`.
5. Open Export, click **Connect Canva account**, then use **Continue with Google** on Canva's sign-in page if that is how the Canva account is registered.

Canva access and refresh tokens stay in the local ignored `generated/.canva-connection.json` file and are removed when the user clicks Disconnect. A public integration must pass Canva's review before it can be offered to all Canva users.

## Edit an uploaded image

Open **Import → Edit Image**, then:

1. Drop a PNG, JPG, or WebP image up to 20 MB.
2. Describe the requested change or use one of the quick suggestions.
3. Choose a configured ChatGPT Images or Gemini provider.
4. Select which visual properties should be preserved and create the edited version.

The uploaded original is kept separately under the ignored `generated/uploads` directory. The edited image is recorded as a durable `provider_image_edit` version and opens directly in Review, where it can be refined again, approved, downloaded, or exported to Canva.
