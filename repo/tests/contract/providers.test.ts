import { describe, expect, it } from "vitest";
import { MemoryCredentialVault } from "@bulkimg/credentials";
import { LiveHttpProviderBoundary, MockProvider } from "@bulkimg/providers";

describe("provider contract", () => {
  it("mock provider sends exact prompt and imageCount 1 in compare mode", async () => {
    const provider = new MockProvider({ providerId: "mock-gemini", displayName: "Gemini Mock" });
    const result = await provider.generateImage({
      runId: "cmp1",
      jobId: "job1",
      providerId: "mock-gemini",
      modelId: "m1",
      assetRequestId: "a1",
      sourceRowNumber: 2,
      filename: "apple",
      prompt: "Glossy apple tile",
      promptPolicy: "exact_csv_passthrough",
      imageCount: 1,
      aspectRatio: "1:1",
      outputIntent: "provider_comparison"
    });
    expect(result.status).toBe("success");
    expect(result.providerRequest.prompt).toBe("Glossy apple tile");
    expect(result.providerRequest.imageCount).toBe(1);
  });

  it("normalizes deterministic provider failures", async () => {
    const provider = new MockProvider({ providerId: "mock-openai", displayName: "OpenAI Mock", failPrompts: ["fail"] });
    const result = await provider.generateImage({
      runId: "cmp1",
      jobId: "job1",
      providerId: "mock-openai",
      modelId: "m1",
      assetRequestId: "a1",
      sourceRowNumber: 2,
      filename: "apple",
      prompt: "please fail this",
      promptPolicy: "exact_csv_passthrough",
      imageCount: 1,
      aspectRatio: "1:1",
      outputIntent: "provider_comparison"
    });
    expect(result.status).toBe("failed");
    if (result.status === "failed") expect(result.normalizedError.code).toBe("provider_generation_error");
  });

  it("live boundary validates credentials without exposing secrets", async () => {
    const vault = new MemoryCredentialVault();
    const provider = new LiveHttpProviderBoundary("openai", "OpenAI Images", vault, {
      providerId: "openai",
      modelIds: ["gpt-image-1"],
      supportedAspectRatios: ["1:1"],
      supportsTransparentBackground: true
    });
    const missing = await provider.validateCredential({ providerId: "openai" });
    expect(missing.ok).toBe(false);
    await vault.setSecret("openai", "sk-secret-value");
    const present = await provider.validateCredential({ providerId: "openai" });
    expect(present.ok).toBe(true);
    expect(await vault.getRedacted("openai")).not.toContain("secret-value");
  });
});
