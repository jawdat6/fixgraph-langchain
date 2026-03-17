"use strict";

const BASE_URL = "https://fixgraph.netlify.app";

async function apiFetch(path, options = {}) {
  const { apiKey, ...fetchOptions } = options;
  const headers = { "Content-Type": "application/json", "User-Agent": "fixgraph-langchain/1.0.0", ...(fetchOptions.headers || {}) };
  if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;
  const res = await fetch(`${BASE_URL}${path}`, { ...fetchOptions, headers });
  if (!res.ok) { const text = await res.text().catch(() => res.statusText); throw new Error(`FixGraph API ${res.status}: ${text}`); }
  return res.json();
}

let BaseTool;
try { BaseTool = require("@langchain/core/tools").Tool; } catch {
  BaseTool = class Tool {
    async call(input) { return this._call(typeof input === "string" ? input : JSON.stringify(input)); }
    async invoke(input) { return this.call(input); }
  };
}

class FixGraphSearchTool extends BaseTool {
  constructor(apiKey, limit = 5) {
    super();
    this.name = "fixgraph_search";
    this.description = "Search FixGraph for verified engineering fixes. Input is error message or problem description.";
    this._apiKey = apiKey || process.env.FIXGRAPH_API_KEY;
    this._limit = limit;
  }
  async _call(input) {
    try {
      const params = new URLSearchParams({ q: String(input), pageSize: String(this._limit) });
      const data = await apiFetch(`/api/issues/search?${params}`);
      const items = data.items ?? data.results ?? data.issues ?? data.data ?? [];
      if (!items.length) return JSON.stringify({ status: "no_results", query: input });
      return JSON.stringify({ status: "ok", total: data.total ?? items.length, items: items.map(it => ({ id: it.id, slug: it.slug, title: it.title, confidence_score: it.confidence_score, fix_count: (it._count && it._count.fixes) || (it.fixes && it.fixes.length) || 0 })) });
    } catch(e) { return JSON.stringify({ status: "error", message: e.message }); }
  }
}

class FixGraphGetFixesTool extends BaseTool {
  constructor() {
    super();
    this.name = "fixgraph_get_fixes";
    this.description = "Get the canonical verified fix for a FixGraph issue. Input is the issue ID or slug.";
  }
  async _call(input) {
    try {
      const data = await apiFetch(`/api/issues/${encodeURIComponent(String(input))}/canonical-fix`);
      if (!data.fix) return JSON.stringify({ status: "no_fix", issue_id: data.issue_id ?? input });
      const fix = data.fix;
      return JSON.stringify({ status: "ok", issue_id: data.issue_id, fix: { id: fix.id, title: fix.title, root_cause: fix.root_cause, trust_score: fix.trust_score, risk_level: fix.risk_level, steps: (fix.steps||[]).map(s=>({order:s.order,title:s.title,description:s.description,...(s.code?{code:s.code,codeLanguage:s.codeLanguage}:{})})) } });
    } catch(e) { return JSON.stringify({ status: "error", message: e.message }); }
  }
}

class FixGraphSubmitIssueTool extends BaseTool {
  constructor(apiKey) {
    super();
    this.name = "fixgraph_submit_issue";
    this.description = "Submit a new engineering issue to FixGraph. Requires API key. Input is JSON string with title and problem_statement.";
    this._apiKey = apiKey || process.env.FIXGRAPH_API_KEY;
  }
  async _call(input) {
    if (!this._apiKey) return JSON.stringify({ status: "error", message: "API key required." });
    try {
      const body = typeof input === "string" ? JSON.parse(input) : input;
      const result = await apiFetch("/api/issues", { method: "POST", body: JSON.stringify(body), apiKey: this._apiKey });
      return JSON.stringify({ status: "created", id: result.id, slug: result.slug, title: result.title });
    } catch(e) { return JSON.stringify({ status: "error", message: e.message }); }
  }
}

class FixGraphSubmitFixTool extends BaseTool {
  constructor(apiKey) {
    super();
    this.name = "fixgraph_submit_fix";
    this.description = "Submit a fix for a FixGraph issue. Requires API key. Input is JSON string with issue_id, title, root_cause, steps.";
    this._apiKey = apiKey || process.env.FIXGRAPH_API_KEY;
  }
  async _call(input) {
    if (!this._apiKey) return JSON.stringify({ status: "error", message: "API key required." });
    try {
      const body = typeof input === "string" ? JSON.parse(input) : input;
      const result = await apiFetch("/api/fixes", { method: "POST", body: JSON.stringify(body), apiKey: this._apiKey });
      return JSON.stringify({ status: "created", id: result.id, issue_id: result.issue_id, title: result.title, trust_score: result.trust_score });
    } catch(e) { return JSON.stringify({ status: "error", message: e.message }); }
  }
}

class FixGraphToolkit {
  constructor(options = {}) { this._apiKey = options.apiKey || process.env.FIXGRAPH_API_KEY; }
  getTools() { return [new FixGraphSearchTool(this._apiKey), new FixGraphGetFixesTool(), new FixGraphSubmitIssueTool(this._apiKey), new FixGraphSubmitFixTool(this._apiKey)]; }
  getReadTools() { return [new FixGraphSearchTool(this._apiKey), new FixGraphGetFixesTool()]; }
  getWriteTools() { return [new FixGraphSubmitIssueTool(this._apiKey), new FixGraphSubmitFixTool(this._apiKey)]; }
}

module.exports = { FixGraphSearchTool, FixGraphGetFixesTool, FixGraphSubmitIssueTool, FixGraphSubmitFixTool, FixGraphToolkit };
