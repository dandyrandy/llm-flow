# @llm-flow/multi-model — AGENTS.md

Package-level agent context. See workspace [`/AGENTS.md`](../../AGENTS.md) for repo-wide conventions.

## What this package is

One job: run a prompt against N AI provider CLIs in parallel, persist the results as a session, return a structured report. Stateless library core wrapped by both a CLI binary and an MCP server.

User-facing entry points:

- `multi-model query …`   — primary CLI subcommand
- `multi-model doctor …`  — provider availability check
- `multi-model mcp`       — start an stdio MCP server exposing the same operations as tools
- `import { fanOut, doctor } from '@llm-flow/multi-model'` — library use

## Setup

From the workspace root:

```bash
npm install
npm run build --workspace @llm-flow/multi-model
npm run typecheck --workspace @llm-flow/multi-model
```

After `build`, the CLI is at `dist/cli/index.js` (the `bin` shim wires it to `multi-model`).

Smoke test:

```bash
node dist/cli/index.js doctor --json
```

## Project structure

```
packages/multi-model/
├── package.json
├── tsconfig.json
├── README.md                    # user-facing
├── AGENTS.md                    # this file (CLAUDE.md → AGENTS.md)
├── docs/
│   ├── architecture.md          # how the layers fit together
│   ├── providers.md             # how to add a new provider
│   └── mcp-integration.md       # the MCP server, when to prefer it over the CLI
└── src/
    ├── index.ts                 # public library exports
    ├── types.ts                 # all shared types live here
    ├── core/
    │   ├── fanout.ts            # the parallel-query orchestrator
    │   └── session.ts           # session id + on-disk artifact writer
    ├── providers/
    │   ├── base.ts              # BaseProvider (spawn + which + invocation contract)
    │   ├── claude.ts            # ClaudeProvider
    │   ├── gemini.ts            # GeminiProvider
    │   ├── codex.ts             # CodexProvider
    │   └── index.ts             # registry: PROVIDERS, PROVIDER_NAMES, getProvider
    └── cli/
        ├── index.ts             # subcommand dispatch
        ├── args.ts              # parser
        ├── query.ts             # `multi-model query`
        ├── doctor.ts            # `multi-model doctor`
        └── mcp.ts               # `multi-model mcp` (stdio MCP server)
```

## Conventions

- **All shared types in `src/types.ts`.** Don't scatter type aliases across files.
- **Providers extend `BaseProvider`** and only override `buildInvocation(prompt, profile)`. The base class handles availability caching, spawning, timeouts, stdio. Don't reimplement spawn logic.
- **The library core is stateless and filesystem-aware via injection.** `fanOut()` accepts a `sessionRoot`. Don't hardwire paths inside `core/`.
- **The CLI is a thin layer.** It parses args, calls library functions, formats output. No business logic in `cli/`.
- **The MCP server is a thinner layer.** It maps tool calls to library functions. Schemas live in `cli/mcp.ts` next to the handlers.
- **Imports use `.js` extensions** (NodeNext ESM). Don't drop the extension just because the source is `.ts`.

## Adding things

- **New provider**: see [`docs/providers.md`](./docs/providers.md).
- **New CLI subcommand**: add `src/cli/<name>.ts`, register in `src/cli/index.ts`, update the `USAGE` string. Match the shape of `query.ts`.
- **New MCP tool**: add to the `tools` array in `setRequestHandler(ListToolsRequestSchema, …)` and the dispatcher in `setRequestHandler(CallToolRequestSchema, …)` in `src/cli/mcp.ts`.

## Things easy to forget

- `BaseProvider.isAvailable()` caches the result per process — fine for the CLI, watch out if you ever add a long-running service that re-checks availability.
- `runCommand` in `providers/base.ts` always closes stdin after writing input. Provider CLIs that demand interactive input won't work; this is intentional.
- The default per-provider timeout is 5 minutes. Override per call with `--timeout-ms`.
- Sessions land at `.llm-flow/sessions/<id>/` *relative to the CWD by default*. Pass `--session-root` to override.
