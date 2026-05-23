import type {
  CredentialProbeInput,
  CredentialProbeResult,
  GenerateImageInput,
  GenerateImageResult,
  ProviderCapabilities,
  ProviderError
} from "@bulkimg/domain";
import type { CredentialVault } from "@bulkimg/credentials";

export type ImageProviderAdapter = {
  providerId: string;
  displayName: string;
  adapterVersion: string;
  getCapabilities(): Promise<ProviderCapabilities>;
  validateCredential(input: CredentialProbeInput): Promise<CredentialProbeResult>;
  generateImage(input: GenerateImageInput): Promise<GenerateImageResult>;
  normalizeError(error: unknown): ProviderError;
};

export class ProviderRegistry {
  private adapters = new Map<string, ImageProviderAdapter>();

  register(adapter: ImageProviderAdapter): void {
    this.adapters.set(adapter.providerId, adapter);
  }

  get(providerId: string): ImageProviderAdapter {
    const adapter = this.adapters.get(providerId);
    if (!adapter) throw new Error(`Provider adapter not registered: ${providerId}`);
    return adapter;
  }

  list(): ImageProviderAdapter[] {
    return [...this.adapters.values()];
  }
}

export class MockProvider implements ImageProviderAdapter {
  readonly providerId: string;
  readonly displayName: string;
  readonly adapterVersion = "0.1.0";

  constructor(input: { providerId: string; displayName: string; failPrompts?: string[]; estimatedCostPerImage?: number }) {
    this.providerId = input.providerId;
    this.displayName = input.displayName;
    this.failPrompts = input.failPrompts ?? [];
    this.estimatedCostPerImage = input.estimatedCostPerImage ?? 0.01;
  }

  private readonly failPrompts: string[];
  private readonly estimatedCostPerImage: number;

  async getCapabilities(): Promise<ProviderCapabilities> {
    return {
      providerId: this.providerId,
      modelIds: [`${this.providerId}-mock-model`],
      supportedAspectRatios: ["1:1", "16:9", "9:16"],
      supportsTransparentBackground: true,
      estimatedCostPerImage: this.estimatedCostPerImage
    };
  }

  async validateCredential(input: CredentialProbeInput): Promise<CredentialProbeResult> {
    return { ok: true, providerId: input.providerId, checkedAt: new Date().toISOString() };
  }

  async generateImage(input: GenerateImageInput): Promise<GenerateImageResult> {
    const started = performance.now();
    const providerRequest = {
      providerId: this.providerId,
      modelId: input.modelId,
      prompt: input.prompt,
      imageCount: input.imageCount,
      outputIntent: input.outputIntent,
      promptPolicy: input.promptPolicy
    };
    if (this.failPrompts.some((fragment) => input.prompt.includes(fragment))) {
      return {
        status: "failed",
        providerId: this.providerId,
        modelId: input.modelId,
        providerRequest,
        normalizedError: {
          code: "provider_generation_error",
          message: `${this.displayName} failed for deterministic test prompt.`,
          retryable: true
        },
        generationTimeMs: Math.round(performance.now() - started),
        estimatedCost: this.estimatedCostPerImage
      };
    }
    return {
      status: "success",
      providerId: this.providerId,
      modelId: input.modelId,
      imageBytes: createDeterministicPng(input.prompt, this.providerId),
      mimeType: "image/png",
      providerRequest,
      providerResponse: {
        providerId: this.providerId,
        normalized: true,
        promptEcho: input.prompt
      },
      generationTimeMs: Math.round(performance.now() - started),
      estimatedCost: this.estimatedCostPerImage,
      actualCost: this.estimatedCostPerImage
    };
  }

  normalizeError(error: unknown): ProviderError {
    return normalizeProviderError(error);
  }
}

export class LiveHttpProviderBoundary implements ImageProviderAdapter {
  readonly adapterVersion = "0.1.0";

  constructor(
    readonly providerId: string,
    readonly displayName: string,
    private readonly vault: CredentialVault,
    private readonly capabilities: ProviderCapabilities
  ) {}

  async getCapabilities(): Promise<ProviderCapabilities> {
    return this.capabilities;
  }

  async validateCredential(input: CredentialProbeInput): Promise<CredentialProbeResult> {
    const hasSecret = await this.vault.hasSecret(this.providerId);
    if (!hasSecret) {
      return {
        ok: false,
        providerId: input.providerId,
        checkedAt: new Date().toISOString(),
        error: { code: "provider_auth_error", message: "Credential is missing.", retryable: false }
      };
    }
    return { ok: true, providerId: input.providerId, checkedAt: new Date().toISOString() };
  }

  async generateImage(input: GenerateImageInput): Promise<GenerateImageResult> {
    const probe = await this.validateCredential({ providerId: this.providerId });
    if (!probe.ok) {
      return {
        status: "failed",
        providerId: this.providerId,
        modelId: input.modelId,
        providerRequest: {
          providerId: this.providerId,
          modelId: input.modelId,
          prompt: input.prompt,
          outputIntent: input.outputIntent
        },
        normalizedError: probe.error,
        generationTimeMs: 0
      };
    }
    return {
      status: "failed",
      providerId: this.providerId,
      modelId: input.modelId,
      providerRequest: {
        providerId: this.providerId,
        modelId: input.modelId,
        prompt: input.prompt,
        outputIntent: input.outputIntent
      },
      normalizedError: {
        code: "provider_unavailable",
        message: "Live provider boundary is configured, but network generation is intentionally disabled until credentials and terms are explicitly enabled.",
        retryable: false
      },
      generationTimeMs: 0
    };
  }

  normalizeError(error: unknown): ProviderError {
    return normalizeProviderError(error);
  }
}

export function normalizeProviderError(error: unknown): ProviderError {
  if (error && typeof error === "object" && "code" in error && "message" in error) {
    const candidate = error as ProviderError;
    return {
      code: candidate.code,
      message: candidate.message,
      retryable: candidate.retryable ?? false,
      redactedDetails: candidate.redactedDetails
    };
  }
  return {
    code: "provider_unknown_error",
    message: error instanceof Error ? error.message : "Unknown provider error.",
    retryable: false
  };
}

export function createDefaultProviderRegistry(): ProviderRegistry {
  const registry = new ProviderRegistry();
  registry.register(new MockProvider({ providerId: "mock-gemini", displayName: "Gemini / Imagen Mock" }));
  registry.register(new MockProvider({ providerId: "mock-openai", displayName: "OpenAI Images Mock" }));
  registry.register(new MockProvider({ providerId: "mock-stability", displayName: "Stability Mock" }));
  return registry;
}

function createDeterministicPng(prompt: string, providerId: string): Uint8Array {
  const base = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lR7R4QAAAABJRU5ErkJggg==",
    "base64"
  );
  const marker = Buffer.from(`${providerId}:${prompt}`, "utf8");
  return Buffer.concat([base, marker]);
}
