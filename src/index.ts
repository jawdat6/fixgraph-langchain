import { Tool } from "@langchain/core/tools";

export interface FixGraphResult {
  id: string;
  title: string;
  trust_score?: number;
  root_cause?: string;
  steps?: Array<{ title?: string; description?: string; code?: string }>;
  tags?: string[];
  slug?: string;
}

export interface FixGraphToolOptions {
  apiKey?: string;
  baseUrl?: string;
  limit?: number;
}

export class FixGraphTool extends Tool {
  name = "fixgraph_search";
  description =
    "Search FixGraph for engineering fixes and solutions. Input is an error message or technical problem description. Returns verified fixes with root cause analysis and step-by-step solutions.";

  private apiKey: string;
  private baseUrl: string;
  private limit: number;

  constructor(options: FixGraphToolOptions = {}) {
    super();
    this.apiKey = options.apiKey || process.env.FIXGRAPH_API_KEY || "";
    this.baseUrl = options.baseUrl || "https://fixgraph.netlify.app";
    this.limit = options.limit || 3;
  }

  async _call(input: string): Promise<string> {
    const params = new URLSearchParams({
      q: input,
      limit: String(this.limit),
    });
    const url = `${this.baseUrl}/api/issues/search?${params}`;
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": "fixgraph-langchain/0.1.0",
    };
    if (this.apiKey) headers["Authorization"] = `Bearer ${this.apiKey}`;

    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`FixGraph API error: ${res.status}`);
    const data = await res.json();
    const issues: FixGraphResult[] =
      data.items ?? data.results ?? data.issues ?? data.data ?? [];

    if (issues.length === 0) return `No fixes found for: ${input}`;

    return issues
      .map((issue, i) => {
        const lines: string[] = [`## Fix ${i + 1}: ${issue.title}`];
        if (issue.trust_score != null)
          lines.push(`Trust: ${issue.trust_score}%`);
        if (issue.root_cause) lines.push(`\nRoot Cause: ${issue.root_cause}`);
        if (issue.steps && issue.steps.length > 0) {
          lines.push("\nSteps:");
          issue.steps.forEach((s, j) => {
            const title = s.title ? `${s.title}: ` : "";
            lines.push(`  ${j + 1}. ${title}${s.description || ""}`);
            if (s.code) lines.push(`\`\`\`\n${s.code}\n\`\`\``);
          });
        }
        if (issue.slug || issue.id) {
          lines.push(
            `\nURL: ${this.baseUrl}/issues/${issue.slug || issue.id}`
          );
        }
        return lines.join("\n");
      })
      .join("\n\n---\n\n");
  }
}
