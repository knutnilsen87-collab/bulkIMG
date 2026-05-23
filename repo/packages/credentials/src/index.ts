export type CredentialRecord = {
  providerId: string;
  credentialRef: string;
  redactedPreview: string;
  storedAt: string;
};

export type CredentialVault = {
  setSecret(providerId: string, secret: string): Promise<CredentialRecord>;
  getSecret(providerId: string): Promise<string | undefined>;
  hasSecret(providerId: string): Promise<boolean>;
  getRedacted(providerId: string): Promise<string | undefined>;
  deleteSecret(providerId: string): Promise<void>;
};

export class MemoryCredentialVault implements CredentialVault {
  private secrets = new Map<string, string>();
  private records = new Map<string, CredentialRecord>();

  async setSecret(providerId: string, secret: string): Promise<CredentialRecord> {
    if (!secret.trim()) throw new Error("Credential secret cannot be empty.");
    const record = {
      providerId,
      credentialRef: `vault://${providerId}`,
      redactedPreview: redactSecret(secret),
      storedAt: new Date().toISOString()
    };
    this.secrets.set(providerId, secret);
    this.records.set(providerId, record);
    return record;
  }

  async getSecret(providerId: string): Promise<string | undefined> {
    return this.secrets.get(providerId);
  }

  async hasSecret(providerId: string): Promise<boolean> {
    return this.secrets.has(providerId);
  }

  async getRedacted(providerId: string): Promise<string | undefined> {
    return this.records.get(providerId)?.redactedPreview;
  }

  async deleteSecret(providerId: string): Promise<void> {
    this.secrets.delete(providerId);
    this.records.delete(providerId);
  }
}

export function redactSecret(secret: string): string {
  if (secret.length <= 8) return "••••";
  return `${secret.slice(0, 3)}…${secret.slice(-3)}`;
}

export function redactObject(input: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (/key|secret|token|authorization|credential/i.test(key)) {
      result[key] = "[REDACTED]";
    } else if (value && typeof value === "object" && !Array.isArray(value)) {
      result[key] = redactObject(value as Record<string, unknown>);
    } else {
      result[key] = value;
    }
  }
  return result;
}
