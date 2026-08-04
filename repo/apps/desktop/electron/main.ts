import { app, BrowserWindow, shell } from "electron";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ProviderApiMiddlewareHost } from "../src/server-provider-api.js";

type Route = {
  prefix: string;
  handler: (request: IncomingMessage, response: ServerResponse) => void | Promise<void>;
};

const mimeTypes: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ico": "image/x-icon"
};

let mainWindow: BrowserWindow | undefined;
let localServer: ReturnType<typeof createServer> | undefined;

async function createWindow(): Promise<void> {
  prepareRuntime();
  const baseUrl = await startLocalServer();

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 1100,
    minHeight: 760,
    title: "bulkIMG",
    backgroundColor: "#f6f7fb",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: "deny" };
  });

  await mainWindow.loadURL(baseUrl);
}

function prepareRuntime(): void {
  const dataDir = app.getPath("userData");
  mkdirSync(dataDir, { recursive: true });
  process.chdir(dataDir);

  for (const envPath of [
    path.join(dataDir, ".env"),
    path.join(process.resourcesPath, ".env"),
    path.join(app.getAppPath(), ".env")
  ]) {
    loadEnvFile(envPath);
  }
}

function loadEnvFile(filePath: string): void {
  if (!existsSync(filePath)) return;
  const content = readFileSync(filePath, "utf8");
  for (const line of content.split(/\r?\n/u)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separator = trimmed.indexOf("=");
    if (separator <= 0) continue;
    const name = trimmed.slice(0, separator).trim();
    const rawValue = trimmed.slice(separator + 1).trim();
    if (!name || process.env[name]) continue;
    process.env[name] = rawValue.replace(/^['"]|['"]$/gu, "");
  }
}

async function startLocalServer(): Promise<string> {
  const routes: Route[] = [];
  const middlewareHost: ProviderApiMiddlewareHost = {
    use(prefix, handler) {
      routes.push({ prefix, handler });
    }
  };
  const { registerAuroraProviderApi } = await import("../src/server-provider-api.js");
  registerAuroraProviderApi(middlewareHost);

  const rendererRoot = path.resolve(__dirname, "..", "build");
  localServer = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? "/", "http://127.0.0.1");
      const route = routes.find((candidate) => url.pathname === candidate.prefix || url.pathname.startsWith(`${candidate.prefix}/`));
      if (route) {
        const originalUrl = request.url;
        request.url = `${url.pathname.slice(route.prefix.length) || "/"}${url.search}`;
        await route.handler(request, response);
        request.url = originalUrl;
        return;
      }
      await serveStatic(rendererRoot, url.pathname, response);
    } catch (error) {
      if (!response.writableEnded) {
        response.statusCode = 500;
        response.setHeader("Content-Type", "application/json");
        response.end(JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error." }));
      }
    }
  });

  const configuredPort = getConfiguredLocalPort();
  const port = await new Promise<number>((resolve, reject) => {
    localServer?.once("error", reject);
    localServer?.listen(configuredPort, "127.0.0.1", () => {
      const address = localServer?.address();
      if (typeof address === "object" && address?.port) resolve(address.port);
      else reject(new Error("Could not start local app server."));
    });
  });

  return `http://127.0.0.1:${port}/`;
}

function getConfiguredLocalPort(): number {
  const redirectUri = process.env.CANVA_REDIRECT_URI?.trim();
  if (!redirectUri) return 0;
  try {
    const url = new URL(redirectUri);
    if (url.hostname !== "127.0.0.1") return 0;
    const port = Number(url.port);
    return Number.isInteger(port) && port > 0 && port <= 65_535 ? port : 0;
  } catch {
    return 0;
  }
}

async function serveStatic(root: string, pathname: string, response: ServerResponse): Promise<void> {
  const requested = decodeURIComponent(pathname === "/" ? "/index.html" : pathname);
  const filePath = path.resolve(root, requested.replace(/^\/+/u, ""));
  if (!filePath.startsWith(root)) {
    response.statusCode = 403;
    response.end("Forbidden");
    return;
  }

  try {
    const data = await readFile(filePath);
    response.statusCode = 200;
    response.setHeader("Content-Type", mimeTypes[path.extname(filePath).toLowerCase()] ?? "application/octet-stream");
    response.end(data);
  } catch {
    const indexPath = path.join(root, "index.html");
    response.statusCode = 200;
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    response.end(await readFile(indexPath));
  }
}

app.whenReady().then(createWindow).catch((error) => {
  console.error(error);
  app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) void createWindow();
});

app.on("window-all-closed", () => {
  localServer?.close();
  if (process.platform !== "darwin") app.quit();
});
