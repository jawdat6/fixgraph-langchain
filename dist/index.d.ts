export interface FixGraphToolOptions { apiKey?: string; baseUrl?: string; limit?: number; }
export declare class FixGraphSearchTool { name: string; description: string; constructor(apiKey?: string, limit?: number); _call(input: string): Promise<string>; }
export declare class FixGraphGetFixesTool { name: string; description: string; _call(input: string): Promise<string>; }
export declare class FixGraphSubmitIssueTool { name: string; description: string; constructor(apiKey?: string); _call(input: string): Promise<string>; }
export declare class FixGraphSubmitFixTool { name: string; description: string; constructor(apiKey?: string); _call(input: string): Promise<string>; }
export declare class FixGraphToolkit { constructor(options?: FixGraphToolOptions); getTools(): any[]; getReadTools(): any[]; getWriteTools(): any[]; }
