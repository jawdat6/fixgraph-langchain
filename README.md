# fixgraph-langchain

LangChain tool for [FixGraph](https://fixgraph.netlify.app) — search 25,000+ community-verified engineering fixes directly from your AI agent.

## Install

```bash
npm install fixgraph-langchain
```

## Usage

```typescript
import { FixGraphTool } from "fixgraph-langchain";
import { ChatAnthropic } from "@langchain/anthropic";
import { AgentExecutor, createToolCallingAgent } from "langchain/agents";
import { ChatPromptTemplate } from "@langchain/core/prompts";

const tools = [new FixGraphTool()];

const llm = new ChatAnthropic({ model: "claude-opus-4-6" });
const prompt = ChatPromptTemplate.fromMessages([
  ["system", "You are a helpful engineering assistant."],
  ["human", "{input}"],
  ["placeholder", "{agent_scratchpad}"],
]);

const agent = await createToolCallingAgent({ llm, tools, prompt });
const executor = new AgentExecutor({ agent, tools });

const result = await executor.invoke({
  input: "TypeError: Cannot read properties of undefined (reading 'map')",
});
console.log(result.output);
```

## Options

| Option | Default | Description |
|--------|---------|-------------|
| `apiKey` | `FIXGRAPH_API_KEY` env | Optional API key for write access |
| `baseUrl` | `https://fixgraph.netlify.app` | FixGraph instance URL |
| `limit` | `3` | Number of results to return |

## Links

- [fixgraph.netlify.app](https://fixgraph.netlify.app)
- [GitHub](https://github.com/jawdat6/fixgraph-langchain)
