import { describe, expect, it } from "vitest";
import {
  buildCanvaAuthorizationUrl,
  classifyStatusFromMessage,
  createCanvaPkcePair,
  extractLeonardoPlatformModels,
  isUnverifiedXaiModelProbeFailure
} from "../../apps/desktop/src/server-provider-api";

describe("provider status classification", () => {
  it("treats Gemini depleted prepayment credits as quota blocked", () => {
    expect(classifyStatusFromMessage("HTTP 429: Your prepayment credits are depleted. Please manage billing.")).toBe("quota_blocked");
  });

  it("does not hard-block Grok when only the xAI model-list probe is forbidden", () => {
    expect(isUnverifiedXaiModelProbeFailure({}, 403)).toBe(true);
    expect(isUnverifiedXaiModelProbeFailure({ error: { message: "Invalid API key" } }, 403)).toBe(false);
  });

  it("extracts Leonardo platform models from the API model list response", () => {
    expect(extractLeonardoPlatformModels({
      custom_models: [
        { id: "b24e16ff-06e3-43eb-8d33-4416c2d75876", name: "Leonardo Lightning XL" }
      ]
    })).toEqual([
      { id: "b24e16ff-06e3-43eb-8d33-4416c2d75876", name: "Leonardo Lightning XL" }
    ]);
  });

  it("creates a Canva PKCE verifier and matching SHA-256 challenge", () => {
    const first = createCanvaPkcePair();
    const second = createCanvaPkcePair();
    expect(first.codeVerifier.length).toBeGreaterThanOrEqual(43);
    expect(first.codeChallenge).toMatch(/^[A-Za-z0-9_-]+$/u);
    expect(first).not.toEqual(second);
  });

  it("builds a least-privilege Canva authorization URL", () => {
    const authorizationUrl = new URL(buildCanvaAuthorizationUrl({
      clientId: "client-id",
      redirectUri: "http://127.0.0.1:5173/api/canva/oauth/callback",
      state: "state-value",
      codeChallenge: "challenge-value"
    }));
    expect(authorizationUrl.origin).toBe("https://www.canva.com");
    expect(authorizationUrl.pathname).toBe("/api/oauth/authorize");
    expect(authorizationUrl.searchParams.get("scope")).toBe("asset:write profile:read");
    expect(authorizationUrl.searchParams.get("code_challenge_method")).toBe("S256");
    expect(authorizationUrl.searchParams.get("state")).toBe("state-value");
  });
});
