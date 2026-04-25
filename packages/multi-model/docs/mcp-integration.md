# MCP integration

`multi-model mcp` starts a Model Context Protocol server over stdio that exposes the same operations as the CLI subcommands, but as structured tool calls the LLM can invoke directly.

## When to use the MCP server vs the CLI

| Scenario | Use |
|---|---|
| A subagent needs to inspect results inline (e.g. comparing verdicts) | MCP |
| A workflow needs the on-disk artifacts and downstream phases will read them | Either; CLI is simpler |
| Building a long-running orchestration service | MCP (one process; tool calls are cheap) |
| One-shot from a shell or CI step | CLI |
| Debugging what's happening | CLI (you can see argv and read the output) |

Both backends call the same `fanOut()`, so artifacts and behavior are identical. The choice is about how the calling context wants to receive the results.

## Tools exposed

```
query           run a prompt against multiple providers in parallel
doctor          check provider CLI availability
list-providers  list provider names this server supports
```

### `query`

Input schema:

```json
{
  "type": "object",
  "required": ["providers", "prompt"],
  "properties": {
    "providers":   { "type": "array", "items": { "type": "string", "enum": ["claude","gemini","codex"] } },
    "prompt":      { "type": "string" },
    "profile":     { "type": "string", "enum": ["balanced", "max-quality"] },
    "sessionId":   { "type": "string" },
    "sessionRoot": { "type": "string" },
    "timeoutMs":   { "type": "number" },
    "cwd":         { "type": "string" }
  }
}
```

Returns the JSON-serialized `FanOutResult` (`{ sessionId, sessionDir, results }`) as the tool content.

### `doctor`

No input. Returns the same payload as `multi-model doctor --json`.

### `list-providers`

No input. Returns a JSON array of provider names.

## How the plugin wires it up

The plugin ships `.mcp.json` at its root:

```json
{
  "mcpServers": {
    "multi-model": {
      "command": "npx",
      "args": ["-y", "--package=@llm-flow/multi-model", "multi-model", "mcp"]
    }
  }
}
```

This launches the server via npx. If the user has `@llm-flow/multi-model` installed globally, npx finds it instantly; otherwise it fetches it on first invocation.

For development against a local checkout, override the command:

```json
{
  "mcpServers": {
    "multi-model": {
      "command": "node",
      "args": ["/absolute/path/to/packages/multi-model/dist/cli/index.js", "mcp"]
    }
  }
}
```

## Tool naming inside Claude Code

Plugin-registered MCP tools are namespaced as:

```
mcp__<server-name>__<tool-name>
```

So the `query` tool from this server appears as `mcp__multi-model__query` in skill instructions and in `allowed-tools` frontmatter (when explicitly allowlisted; plugin-bundled MCP tools generally don't need allowlisting).

## Lifecycle

- The server runs over stdio. Claude Code spawns it on demand and shuts it down when the session ends.
- `fanOut()` is called per `query` request; nothing persists in process memory between calls (session artifacts persist on disk, of course).
- Provider availability is cached per server-process lifetime. If you install a missing provider mid-session, restart the MCP server (or shell into a new Claude Code session) to pick it up.

## Errors

- Tool errors throw and are surfaced to the caller as MCP errors with the message string.
- A `query` that has at least one successful provider returns success at the MCP layer; the caller is responsible for inspecting per-provider `success` flags in the returned `results` array.
