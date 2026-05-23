import React from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

type ReviewDecisionValue = "approved" | "rejected" | "favorite" | "needs_edit";
type AssetRequest = {
  assetRequestId: string;
  filename: string;
  prompt: string;
  category?: string;
  section?: string;
  status: "ready" | "warning" | "blocked" | "generated";
};
type ProviderRecord = {
  providerId: string;
  displayName: string;
  modelIds: string[];
  enabled: boolean;
  credentialStatus: "missing" | "valid" | "invalid" | "not_required";
  capabilityStatus: "unknown" | "ready" | "unsupported";
  supportedAspectRatios: string[];
  estimatedCostPerImage?: number;
  lastProbeAt?: string;
};

const assets: AssetRequest[] = [
  { assetRequestId: "a1", filename: "blueberry_tile_01", prompt: "Blueberry match-3 tile, glossy, cute, centered, transparent background", category: "fruit", section: "tiles", status: "ready" },
  { assetRequestId: "a2", filename: "gold_coin_01", prompt: "Gold coin game currency icon, centered, transparent background", category: "currency", section: "icons", status: "ready" },
  { assetRequestId: "a3", filename: "wooden_crate_01", prompt: "Wooden crate game prop, clean silhouette, transparent background", category: "environment", section: "props", status: "ready" },
  { assetRequestId: "a4", filename: "settings_icon_01", prompt: "Settings gear UI icon, crisp edges, transparent background", category: "ui", section: "icons", status: "ready" },
  { assetRequestId: "a5", filename: "tree?.png", prompt: "Small fantasy tree prop, transparent background", category: "environment", section: "props", status: "blocked" }
];

const providers: ProviderRecord[] = [
  {
    providerId: "mock-gemini",
    displayName: "Gemini / Imagen",
    modelIds: ["imagen-mock"],
    enabled: true,
    credentialStatus: "valid",
    capabilityStatus: "ready",
    supportedAspectRatios: ["1:1", "16:9"],
    estimatedCostPerImage: 0.03,
    lastProbeAt: "Today"
  },
  {
    providerId: "mock-openai",
    displayName: "OpenAI Images",
    modelIds: ["gpt-image-mock"],
    enabled: true,
    credentialStatus: "valid",
    capabilityStatus: "ready",
    supportedAspectRatios: ["1:1", "16:9"],
    estimatedCostPerImage: 0.04,
    lastProbeAt: "Today"
  },
  {
    providerId: "mock-stability",
    displayName: "Stability",
    modelIds: ["stable-mock"],
    enabled: true,
    credentialStatus: "valid",
    capabilityStatus: "ready",
    supportedAspectRatios: ["1:1"],
    estimatedCostPerImage: 0.02,
    lastProbeAt: "Today"
  }
];

const sampleAssets = Object.values(
  assets
    .filter((asset) => asset.status !== "blocked")
    .reduce<Record<string, AssetRequest>>((groups, asset) => ({ ...groups, [asset.category ?? "uncategorized"]: groups[asset.category ?? "uncategorized"] ?? asset }), {})
);

function App() {
  const [active, setActive] = React.useState("Import");
  const [winner, setWinner] = React.useState("mock-gemini");
  const [review, setReview] = React.useState<Record<string, ReviewDecisionValue>>({});
  const readyAssets = assets.filter((asset) => asset.status !== "blocked");
  const approvedCount = Object.values(review).filter((decision) => decision === "approved").length;

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">AURORA<br /><span>Asset Studio</span></div>
        {["Dashboard", "Import", "Provider Test", "Generate", "Review", "Export", "Runs", "Settings"].map((item) => (
          <button className={active === item ? "nav active" : "nav"} key={item} onClick={() => setActive(item)}>
            {item}
            {item === "Review" && approvedCount > 0 ? <span>{approvedCount}</span> : null}
          </button>
        ))}
      </aside>
      <section className="workspace">
        {active === "Dashboard" && <Dashboard readyAssets={readyAssets} approvedCount={approvedCount} />}
        {active === "Import" && <ImportScreen assets={assets} onNext={() => setActive("Provider Test")} />}
        {active === "Provider Test" && <ProviderTest winner={winner} setWinner={setWinner} onNext={() => setActive("Generate")} />}
        {active === "Generate" && <Generate winner={winner} assets={readyAssets} onNext={() => setActive("Review")} />}
        {active === "Review" && <Review assets={readyAssets} review={review} setReview={setReview} />}
        {active === "Export" && <Export approvedCount={approvedCount} total={readyAssets.length} />}
        {active === "Runs" && <Runs winner={winner} />}
        {active === "Settings" && <Settings />}
      </section>
      <aside className="inspector">
        <h2>Current batch</h2>
        <p>workspace/snapshots/demo.csv</p>
        <dl>
          <dt>Ready</dt><dd>{assets.filter((asset) => asset.status === "ready").length}</dd>
          <dt>Warnings</dt><dd>{assets.filter((asset) => asset.status === "warning").length}</dd>
          <dt>Blocked</dt><dd>{assets.filter((asset) => asset.status === "blocked").length}</dd>
          <dt>Prompt policy</dt><dd>Exact CSV passthrough</dd>
        </dl>
      </aside>
    </main>
  );
}

function Dashboard({ readyAssets, approvedCount }: { readyAssets: AssetRequest[]; approvedCount: number }) {
  return (
    <Panel title="Dashboard" action="Retry failed">
      <div className="metric-grid">
        <Metric label="Total assets" value={readyAssets.length} />
        <Metric label="Approved" value={approvedCount} />
        <Metric label="Providers" value={providers.length} />
        <Metric label="Exports ready" value={approvedCount} />
      </div>
      <h3>Next recommended action</h3>
      <p>Test providers on representative prompts before running the full batch.</p>
    </Panel>
  );
}

function ImportScreen({ assets, onNext }: { assets: AssetRequest[]; onNext: () => void }) {
  const ready = assets.filter((asset) => asset.status === "ready").length;
  const warnings = assets.filter((asset) => asset.status === "warning").length;
  const blocked = assets.filter((asset) => asset.status === "blocked").length;
  return (
    <Panel title="CSV analyzed" action="Test providers" onAction={onNext}>
      <div className="summary-line">{assets.length} assets found · {ready} ready · {warnings} warnings · {blocked} blocked</div>
      <div className="table">
        {assets.map((asset) => (
          <div className="row" key={asset.assetRequestId}>
            <span>{asset.filename || "Missing filename"}</span>
            <span>{asset.category ?? "uncategorized"}</span>
            <Status status={asset.status} />
            <span>{asset.prompt}</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function ProviderTest({ winner, setWinner, onNext }: { winner: string; setWinner: (id: string) => void; onNext: () => void }) {
  const projected = sampleAssets.length * providers.length;
  return (
    <Panel title="Provider Test Bench" action="Use winner for batch" onAction={onNext}>
      <div className="summary-line">{sampleAssets.length} prompts · {providers.length} providers · {projected} images · exact prompt mode</div>
      <section className="sample-list">
        {sampleAssets.map((asset) => (
          <article className="prompt-group" key={asset.assetRequestId}>
            <h3>{asset.filename}</h3>
            <p>{asset.prompt}</p>
            <div className="provider-grid">
              {providers.map((provider) => (
                <button className={winner === provider.providerId ? "image-card selected" : "image-card"} key={provider.providerId} onClick={() => setWinner(provider.providerId)}>
                  <span>{provider.displayName}</span>
                  <div className="image-well">{provider.displayName.slice(0, 2)}</div>
                  <small>Prompt hash preserved · {provider.estimatedCostPerImage?.toFixed(2)} USD</small>
                  <strong>{winner === provider.providerId ? "Winner" : "Choose"}</strong>
                </button>
              ))}
            </div>
          </article>
        ))}
      </section>
    </Panel>
  );
}

function Generate({ winner, assets, onNext }: { winner: string; assets: AssetRequest[]; onNext: () => void }) {
  const provider = providers.find((item) => item.providerId === winner);
  return (
    <Panel title="Generate" action="Start batch" onAction={onNext}>
      <div className="batch-card">
        <h3>Ready to start batch</h3>
        <p>{assets.length} assets · fallback provider {provider?.displayName} · approved-only export later</p>
        <p>Estimated cost: ${(assets.length * (provider?.estimatedCostPerImage ?? 0)).toFixed(2)}</p>
      </div>
      <div className="queue">
        {assets.map((asset, index) => <div className="queue-row" key={asset.assetRequestId}><span>{asset.filename}</span><Status status={index < 3 ? "generated" : "ready"} /></div>)}
      </div>
    </Panel>
  );
}

function Review({ assets, review, setReview }: { assets: AssetRequest[]; review: Record<string, ReviewDecisionValue>; setReview: React.Dispatch<React.SetStateAction<Record<string, ReviewDecisionValue>>> }) {
  return (
    <Panel title="Review" action="Approve selected">
      <div className="review-grid">
        {assets.map((asset) => (
          <article className="review-card" key={asset.assetRequestId}>
            <div className="image-well">{asset.filename.slice(0, 2)}</div>
            <h3>{asset.filename}</h3>
            <Status status={review[asset.assetRequestId] ?? "needs_edit"} />
            <div className="button-row">
              <button onClick={() => setReview((prev) => ({ ...prev, [asset.assetRequestId]: "approved" }))}>Approve</button>
              <button onClick={() => setReview((prev) => ({ ...prev, [asset.assetRequestId]: "rejected" }))}>Reject</button>
            </div>
          </article>
        ))}
      </div>
    </Panel>
  );
}

function Export({ approvedCount, total }: { approvedCount: number; total: number }) {
  return (
    <Panel title="Export approved assets" action="Export now">
      <div className="batch-card">
        <h3>Export preview</h3>
        <p>{approvedCount} approved assets will be exported. {total - approvedCount} non-approved assets are excluded by default.</p>
        <label><input type="checkbox" defaultChecked /> Approved only</label>
        <label><input type="checkbox" defaultChecked /> Generate metadata JSON</label>
        <label><input type="checkbox" /> Create spritesheet</label>
      </div>
    </Panel>
  );
}

function Runs({ winner }: { winner: string }) {
  return <Panel title="Runs" action="Open manifest"><p>Latest provider strategy uses {providers.find((provider) => provider.providerId === winner)?.displayName} as fallback.</p></Panel>;
}

function Settings() {
  return (
    <Panel title="Settings" action="Test connection">
      {providers.map((provider) => <p key={provider.providerId}>{provider.displayName}: API key •••••••••••••••• · {provider.credentialStatus}</p>)}
    </Panel>
  );
}

function Panel({ title, action, onAction, children }: React.PropsWithChildren<{ title: string; action: string; onAction?: () => void }>) {
  return <div className="panel"><header><h1>{title}</h1><button className="primary" onClick={onAction}>{action}</button></header>{children}</div>;
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="metric"><strong>{value}</strong><span>{label}</span></div>;
}

function Status({ status }: { status: string }) {
  return <span className={`status ${status}`}>{status.replace("_", " ")}</span>;
}

createRoot(document.getElementById("root")!).render(<App />);
