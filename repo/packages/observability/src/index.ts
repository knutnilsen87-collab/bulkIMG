import { redactObject } from "@bulkimg/credentials";

export type LogLevel = "info" | "warn" | "error";

export type LogEntry = {
  level: LogLevel;
  event: string;
  data: Record<string, unknown>;
  timestamp: string;
};

export class StructuredLogger {
  private readonly entries: LogEntry[] = [];

  info(event: string, data: Record<string, unknown> = {}): void {
    this.write("info", event, data);
  }

  warn(event: string, data: Record<string, unknown> = {}): void {
    this.write("warn", event, data);
  }

  error(event: string, data: Record<string, unknown> = {}): void {
    this.write("error", event, data);
  }

  list(): LogEntry[] {
    return structuredClone(this.entries);
  }

  private write(level: LogLevel, event: string, data: Record<string, unknown>): void {
    this.entries.push({ level, event, data: redactObject(data), timestamp: new Date().toISOString() });
  }
}

export type RunManifest = {
  runId: string;
  status: string;
  sourceFileId?: string;
  resultCount: number;
  successCount: number;
  failureCount: number;
  generatedAt: string;
  artifacts: string[];
};

export function createRunManifest(input: Omit<RunManifest, "generatedAt">): RunManifest {
  return { ...input, generatedAt: new Date().toISOString() };
}
