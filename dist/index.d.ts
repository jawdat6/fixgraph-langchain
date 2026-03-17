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
export declare class FixGraphTool {
  name: string;
  description: string;
  constructor(options?: FixGraphToolOptions);
  _call(input: string): Promise<string>;
}
