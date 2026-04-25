# Architecture — `@llm-flow/multi-model`

This package has three layers. Each layer is shaped so the layer above can be swapped without touching the one below.

```
┌─────────────────────────────┐
│  cli/index.ts               │  ← thin dispatch + arg parsing
│  cli/{query,doctor,mcp}.ts  │  ← surface adapters (CLI / MCP)
└──────────────┬──────────────┘
               │
┌──────────────▼──────────────┐
│  core/fanout.ts             │  ← orchestration, parallel queries
│  core/session.ts            │  ← session ids + on-disk artifacts
└──────────────┬──────────────┘
               │
┌──────────────▼──────────────┐
│  providers/base.ts          │  ← spawn + which + invocation contract
│  providers/{claude,gemini,  │  ← per-CLI flag building
│  codex}.ts                  │
└─────────────────────────────┘
```

## Why this shape

- **Surface adapters are thin.** `cli/query.ts` and `cli/mcp.ts` both call the same `fanOut()`. The CLI exists for shell use and MCP exists for structured LLM tool calls; neither owns logic that the other can't access.
- **The core is stateless.** `fanOut()` takes input, runs work, writes output, returns. Two consecutive calls share nothing in process memory. This means the same code is safe to run inside the MCP server (long-lived) or the CLI (short-lived).
- **Providers know one thing only.** Given a prompt and a profile, build the CLI invocation. Everything else — spawning, timeouts, stdio, availability caching, error normalization — is in `BaseProvider`.

## What `fanOut()` does

`src/core/fanout.ts`:

1. Generates a session id (or accepts one from the caller for replay/grouping).
2. Resolves the session directory under `sessionRoot` (default `.llm-flow/sessions`).
3. Records `startedAt`.
4. Calls `getProvider(name).query(prompt, …)` for every requested provider in parallel via `Promise.all`. Each provider's query is independent — one failing does not affect the others.
5. Records `finishedAt`.
6. Calls `writeSessionArtifacts()`, which creates the directory and writes:
   - `prompt.txt` — verbatim prompt
   - `<provider>.md` — successful response body, one file per provider
   - `<provider>.json` — full `ProviderQueryResult` (success, error, durationMs)
   - `metadata.json` — session metadata
7. Returns `{ sessionId, sessionDir, results }`.

## Failure semantics

- A missing provider CLI is a per-provider failure, not a fan-out failure. The caller sees `success: false, error: "<cli> not on PATH"`.
- A timeout is a per-provider failure. The default is 5 minutes, configurable per call.
- The CLI's `query` subcommand exits 1 only if **every** provider failed. If at least one succeeded, exit 0.

## What's deliberately NOT here

- **No retries.** If a provider fails, it fails. The user can re-run the query.
- **No streaming.** Each provider is asked for a complete response. Streaming would complicate the session-artifact contract for marginal value.
- **No durable state across calls.** Sessions are independent. If you need durable orchestration (e.g. cron-driven runs), that belongs in a higher-level `runner` package, not here.
- **No prompt templating.** Callers pass full prompts. Templating is the job of whoever built the prompt — typically a SKILL.md in the plugin.

## File map

| File | Purpose |
|---|---|
| `src/types.ts` | All shared types. Single source of truth. |
| `src/index.ts` | Public library exports. |
| `src/core/fanout.ts` | The `fanOut()` and `doctor()` entry points. |
| `src/core/session.ts` | Session id generation + on-disk artifacts. |
| `src/providers/base.ts` | Spawning, availability, the invocation contract. |
| `src/providers/{claude,gemini,codex}.ts` | Per-CLI flag adapters. |
| `src/providers/index.ts` | Provider registry. |
| `src/cli/index.ts` | Subcommand dispatch + USAGE banner. |
| `src/cli/args.ts` | Argument parser. |
| `src/cli/query.ts` | `multi-model query`. |
| `src/cli/doctor.ts` | `multi-model doctor`. |
| `src/cli/mcp.ts` | `multi-model mcp` — stdio MCP server. |
