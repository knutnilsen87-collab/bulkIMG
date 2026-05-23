# Provider Contract Specification

## Provider adapter interface
```ts
interface ImageProviderAdapter {
  providerId: string;
  displayName: string;
  adapterVersion: string;
  getCapabilities(): Promise<ProviderCapabilities>;
  validateCredential(input: CredentialProbeInput): Promise<CredentialProbeResult>;
  generateImage(input: GenerateImageInput): Promise<GenerateImageResult>;
  normalizeError(error: unknown): ProviderError;
}
```

## Contract requirements
- Same input shape for every provider.
- Same normalized output shape for every provider.
- Same normalized error taxonomy for every provider.
- Provider-specific settings must be declared in a schema.
- Provider cannot write directly to database or UI.
- Adapter returns image bytes/temp file and metadata; worker owns persistence.

## Required providers
- MockProvider for deterministic tests
- Gemini/Imagen provider
- OpenAI image provider
- Stability provider
- Generic HTTP provider interface for future adapters

## Error taxonomy
provider_auth_error, provider_rate_limit, provider_capability_error, provider_safety_block, provider_timeout, provider_generation_error, provider_unavailable, provider_unknown_error.

## Contract tests
Every provider must pass capability, missing credential, invalid credential, successful generation, rate-limit mapping, unsupported aspect ratio and redaction tests.

---

## Codex Prompt

You are Codex working in the bulkIMG repository. Build the full production-grade product described here, not a throwaway script, prototype or simplified interim path. Preserve package ownership, typed contracts, database migrations, worker state machines, provider boundaries and verification gates. Never mark work complete until lint, typecheck, unit tests, relevant integration tests and relevant Playwright flows pass. Do not introduce broad helper buckets, duplicate core models, renderer secret access or provider-specific coupling in UI code.

### Task
Implement the `Provider Contract Specification` area for bulkIMG.

### Scope
Implement provider contract and provider adapters.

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
`packages/providers`, `tests/contract/providers`

### Verification
Run:
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- affected contract tests
- affected integration tests
- affected Playwright tests

Also add or update documentation and fixtures for the area.

## Compare mode provider contract
Every provider adapter must support comparison mode through the shared generation interface. Compare mode must:
- receive one prompt string
- receive imageCount = 1
- receive outputIntent = provider_comparison
- return normalized metadata
- never persist directly
- never mutate prompts
- report normalized errors for failed provider cards

Provider adapters may expose capabilities but cannot decide comparison sampling, winner selection or batch strategy.
