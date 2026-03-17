import { Tool } from "@langchain/core/tools";

export interface FixGraphResult {
  id: string;
  title: string;
  trust_score?: number;
  root_cause?: string;
  steps?: Array<{ order?: number; title?: string; description?: string; code?: string; codeLanguage?: string }>;
  tags?: string[];
  slug?: string;
  confidence_score?: number;
  freshness_status?: string;
}

export interface FixGraphToolOptions {
  apiKey?: string;
  baseUrl?: string;
  limit?: number;
}

const BASE_URL = "https://fixgraph.netlify.app";

async function apiFetch<T>(path: string, options: RequestInit & { apiKey?: string } = {}): Promise<T> {
  const { apiKey, ...fetchOptions } = options;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": "fixgraph-langchain/1.0.0",
    ...(fetchOptions.headers as Record<string, string> | undefined),
  };
  if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;
  const res = await fetch(`${BASE_URL}${path}`, { ...fetchOptions, headers });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`FixGraph API ${res.status}: ${text}`);
  }
  return res.json() as Promise<T>;
}

export class FixGraphSearchTool extends Tool {
  name = "fixgraph_search";
  description =
    "Search FixGraph for verified engineering fixes by error message, stack trace, or description. " +
    "Returns ranked issues with confidence scores and fix summaries. " +
    "Input is the error message or problem description as a string.";

  constructor(private readonly apiKey?: string, private readonly limit = 5) {
    super();
  }

  async _call(input: string): Promise<string> {
    const params = new URLSearchParams({ q: input, pageSize: String(this.limit) });
    const data = await apiFetch<any>(`/api/issues/search?${params}`);
    const items = data.items ?? data.results ?? data.issues ?? data.data ?? [];
    if (!items.length) return JSON.stringify({ status: "no_results", query: input });
    return JSON.stringify({
      status: "ok",
      total: data.total ?? items.length,
      items: items.map((it: any) => ({
        id: it.id, slug: it.slug, title: it.title,
        confidence_score: it.confidence_score,
        fix_count: it._count?.fixes ?? it.fixes?.length ?? 0,
      })),
    });
  }
}

export class FixGraphGetFixesTool extends Tool {
  name = "fixgraph_get_fixes";
  description =
    "Get the canonical verified fix for a FixGraph issue by ID or slug. " +
    "Returns step-by-step instructions, root cause, trust score, and risk level. " +
    "Input is the issue ID or slug from a search result.";

  async _call(input: string): Promise<string> {
    const data = await apiFetch<any>(`/api/issues/${encodeURIComponent(input)}/canonical-fix`);
    if (!data.fix) return JSON.stringify({ status: "no_fix", issue_id: data.issue_id ?? input });
    const { fix } = data;
    return JSON.stringify({
      status: "ok",
      issue_id: data.issue_id,
      fix: {
        id: fix.id, title: fix.title, root_cause: fix.root_cause,
        trust_score: fix.trust_score, risk_level: fix.risk_level,
        steps: (fix.steps ?? []).map((s: any) => ({
          order: s.order, title: s.title, description: s.description,
          ...(s.code ? { code: s.code, codeLanguage: s.codeLanguage } : {}),
        })),
      },
    });
  }
}

export class FixGraphSubmitIssueTool extends Tool {
  name = "fixgraph_submit_issue";
  description =
    "Submit a new engineering issue to FixGraph. Requires API key (fg_live_...). " +
    "Input must be a JSON string with 'title' (required, 10-200 chars) and 'problem_statement' (required, 20-5000 chars). " +
    "Optional: error_text, category_slug, vendor_slug, product, os, environment, tags (array), source_url. " +
    "Returns the created issue ID.";

  constructor(private readonly apiKey?: string) {
    super();
  }

  async _call(input: string): Promise<string> {
    if (!this.apiKey) {
      return JSON.stringify({ status: "error", message: "API key required. Pass apiKey to FixGraphSubmitIssueTool or set FIXGRAPH_API_KEY." });
    }
    const body = typeof input === "string" ? JSON.parse(input) : input;
    const result = await apiFetch<any>("/api/issues", { method: "POST", body: JSON.stringify(body), apiKey: this.apiKey });
    return JSON.stringify({ status: "created", id: result.id, slug: result.slug, title: result.title, message: `Issue created with ID '${result.id}'.` });
  }
}

export class FixGraphSubmitFixTool extends Tool {
  name = "fixgraph_submit_fix";
  description =
    "Submit a fix for an existing FixGraph issue. Requires API key (fg_live_...). " +
    "Input must be a JSON string with 'issue_id', 'title' (5-200 chars), 'root_cause' (10-2000 chars), and 'steps' (array). " +
    "Each step needs order (int), title (str), description (str). Optional: code, codeLanguage per step. " +
    "Optional: validation, risk_level (low/medium/high/critical). Returns the created fix ID.";

  constructor(private readonly apiKey?: string) {
    super();
  }

  async _call(input: string): Promise<string> {
    if (!this.apiKey) {
      return JSON.stringify({ status: "error", message: "API key required. Pass apiKey to FixGraphSubmitFixTool or set FIXGRAPH_API_KEY." });
    }
    const body = typeof input === "string" ? JSON.parse(input) : input;
    const result = await apiFetch<any>("/api/fixes", { method: "POST", body: JSON.stringify(body), apiKey: this.apiKey });
    return JSON.stringify({ status: "created", id: result.id, issue_id: result.issue_id, title: result.title, trust_score: result.trust_score });
  }
}

export class FixGraphToolkit {
  private readonly apiKey?: string;
  constructor(options: FixGraphToolOptions = {}) {
    this.apiKey = options.apiKey ?? process.env["FIXGRAPH_API_KEY"];
  }
  getTools(): Tool[] {
    return [
      new FixGraphSearchTool(this.apiKey),
      new FixGraphGetFixesTool(),
      new FixGraphSubmitIssueTool(this.apiKey),
      new FixGraphSubmitFixTool(this.apiKey),
    ];
  }
  getReadTools(): Tool[] {
    return [new FixGraphSearchTool(this.apiKey), new FixGraphGetFixesTool()];
  }
  getWriteTools(): Tool[] {
    return [new FixGraphSubmitIssueTool(this.apiKey), new FixGraphSubmitFixTool(this.apiKey)];
  }
}
