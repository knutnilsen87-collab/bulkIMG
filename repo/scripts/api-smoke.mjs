const timeoutMs = Number(process.env.API_SMOKE_TIMEOUT_MS ?? 30000);

const providers = [
  {
    id: "openai",
    label: "ChatGPT / OpenAI",
    keyNames: ["OPENAI_API_KEY"],
    modelNames: ["OPENAI_MODEL"],
    defaultModel: "gpt-4.1-mini",
    listModels: async ({ key }) =>
      requestJson("https://api.openai.com/v1/models", {
        headers: { Authorization: `Bearer ${key}` }
      }),
    generate: async ({ key, model }) =>
      requestJson("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model,
          input: "Reply with exactly: bulkIMG API smoke OK",
          max_output_tokens: 200,
          reasoning: { effort: "minimal" }
        })
      })
  },
  {
    id: "gemini",
    label: "Gemini / Google AI",
    keyNames: ["GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GENERATIVE_AI_API_KEY"],
    modelNames: ["GEMINI_MODEL", "GOOGLE_GEMINI_MODEL"],
    defaultModel: "gemini-3.5-flash",
    listModels: async ({ key }) =>
      requestJson("https://generativelanguage.googleapis.com/v1beta/models", {
        headers: { "x-goog-api-key": key }
      }),
    generate: async ({ key, model }) =>
      requestJson(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: {
          "x-goog-api-key": key,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: "Reply with exactly: bulkIMG API smoke OK" }] }],
          generationConfig: { maxOutputTokens: 20 }
        })
      })
  },
  {
    id: "xai",
    label: "Grok / xAI",
    keyNames: ["XAI_API_KEY", "GROK_API_KEY"],
    modelNames: ["XAI_MODEL", "GROK_MODEL"],
    defaultModel: "grok-4.3",
    listModels: async ({ key }) =>
      requestJson("https://api.x.ai/v1/models", {
        headers: { Authorization: `Bearer ${key}` }
      }),
    generate: async ({ key, model }) =>
      requestJson("https://api.x.ai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: "Reply with exactly: bulkIMG API smoke OK" }],
          stream: false
        })
      })
  }
];

const startedAt = new Date().toISOString();
const results = [];

for (const provider of providers) {
  results.push(await checkProvider(provider));
}

const summary = {
  checkedAt: startedAt,
  ok: results.every((result) => result.status === "ready" || result.status === "not_configured"),
  readyCount: results.filter((result) => result.status === "ready").length,
  notConfiguredCount: results.filter((result) => result.status === "not_configured").length,
  failedCount: results.filter((result) => result.status === "failed").length,
  results
};

console.log(JSON.stringify(summary, null, 2));

if (summary.failedCount > 0) process.exitCode = 1;

async function checkProvider(provider) {
  const keyName = provider.keyNames.find((name) => Boolean(process.env[name]));
  const key = keyName ? process.env[keyName] : undefined;
  const modelName = provider.modelNames.find((name) => Boolean(process.env[name]));
  const model = modelName ? process.env[modelName] : provider.defaultModel;

  if (!key) {
    return {
      provider: provider.id,
      label: provider.label,
      status: "not_configured",
      keyEnvCandidates: provider.keyNames,
      model,
      message: "API key environment variable is not set."
    };
  }

  try {
    const modelsResponse = await provider.listModels({ key });
    if (!modelsResponse.ok) {
      return failure(provider, model, keyName, "models_check_failed", modelsResponse);
    }

    const generationResponse = await provider.generate({ key, model });
    if (!generationResponse.ok || !generationSucceeded(provider.id, generationResponse.body)) {
      return failure(provider, model, keyName, "generation_smoke_failed", generationResponse);
    }

    return {
      provider: provider.id,
      label: provider.label,
      status: "ready",
      keyEnv: keyName,
      model,
      modelsEndpoint: {
        httpStatus: modelsResponse.status,
        modelCount: countModels(modelsResponse.body)
      },
      generationEndpoint: {
        httpStatus: generationResponse.status,
        receivedText: extractText(provider.id, generationResponse.body).slice(0, 80)
      }
    };
  } catch (error) {
    return {
      provider: provider.id,
      label: provider.label,
      status: "failed",
      keyEnv: keyName,
      model,
      stage: "unexpected_error",
      error: redactError(error)
    };
  }
}

function failure(provider, model, keyName, stage, response) {
  return {
    provider: provider.id,
    label: provider.label,
    status: "failed",
    keyEnv: keyName,
    model,
    stage,
    httpStatus: response.status,
    error: sanitizeBody(response.body)
  };
}

async function requestJson(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const text = await response.text();
    let body;
    try {
      body = text ? JSON.parse(text) : {};
    } catch {
      body = { text: text.slice(0, 500) };
    }
    return { ok: response.ok, status: response.status, body: sanitizeBody(body) };
  } finally {
    clearTimeout(timeout);
  }
}

function countModels(body) {
  if (Array.isArray(body?.data)) return body.data.length;
  if (Array.isArray(body?.models)) return body.models.length;
  return undefined;
}

function extractText(providerId, body) {
  if (providerId === "openai") {
    if (typeof body.output_text === "string") return body.output_text;
    return body.output?.flatMap((item) => item.content ?? []).map((content) => content.text ?? "").join(" ") ?? "";
  }
  if (providerId === "gemini") {
    return body.candidates?.flatMap((candidate) => candidate.content?.parts ?? []).map((part) => part.text ?? "").join(" ") ?? "";
  }
  return body.choices?.map((choice) => choice.message?.content ?? "").join(" ") ?? "";
}

function generationSucceeded(providerId, body) {
  if (providerId === "openai") return body.status === "completed" && extractText(providerId, body).length > 0;
  if (providerId === "gemini") return extractText(providerId, body).length > 0;
  return extractText(providerId, body).length > 0;
}

function sanitizeBody(body) {
  if (!body || typeof body !== "object") return body;
  if (Array.isArray(body)) return body.map(sanitizeBody);
  const sanitized = {};
  for (const [key, value] of Object.entries(body)) {
    if (/key|token|secret|authorization|credential/i.test(key)) {
      sanitized[key] = "[REDACTED]";
    } else if (value && typeof value === "object") {
      sanitized[key] = sanitizeBody(value);
    } else if (typeof value === "string" && value.length > 500) {
      sanitized[key] = `${value.slice(0, 500)}...`;
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

function redactError(error) {
  return {
    name: error?.name ?? "Error",
    message: String(error?.message ?? error).replace(/Bearer\s+[A-Za-z0-9._-]+/g, "Bearer [REDACTED]")
  };
}
