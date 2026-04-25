# llm-flow

A focused replacement for an older two-project tangle. Two npm packages, one workspace:

| Package | Purpose |
|---|---|
| [`@llm-flow/multi-model`](./packages/multi-model) | Run a prompt against multiple AI provider CLIs in parallel. Ships as both a CLI binary and an MCP server, backed by the same library core. |
| [`@llm-flow/plugin`](./packages/plugin) | Claude Code plugin shipping the canonical multi-model **analyze → plan → revise → build → review → rebuild → document** workflow. Also distributable as a portable bundle. |

## Install (team members)

Once published, team members install from npm — they don't need this monorepo.

```bash
# 1. The multi-model CLI (required)
npm install -g @llm-flow/multi-model
multi-model doctor

# 2. The plugin (Claude Code plugin mode)
claude marketplace add https://raw.githubusercontent.com/dandyrandy/llm-flow/main/marketplace.json
claude plugin install llm-flow

# Or portable mode (for non-Claude-Code tools):
npx --package @llm-flow/plugin llm-flow-install-portable --project .
```

Inside Claude Code, run `/llm-flow:full-cycle "..."` to start the workflow.

## Quick start (local development on this repo)

```bash
npm install
npm run build
node packages/multi-model/dist/cli/index.js doctor
claude --plugin-dir packages/plugin
```

See [`packages/plugin/README.md`](./packages/plugin/README.md) for usage, config, and customization. See [`packages/multi-model/README.md`](./packages/multi-model/README.md) for the CLI + MCP details. See [`PUBLISHING.md`](./PUBLISHING.md) for release workflow.

## Layout

```
llm-flow/
├── package.json            # workspace root
└── packages/
    ├── multi-model/        # @llm-flow/multi-model — CLI + MCP + library
    │   └── src/{core,cli,mcp,providers}/
    └── plugin/             # @llm-flow/plugin — the Claude Code plugin
        ├── .claude-plugin/plugin.json
        ├── .mcp.json
        ├── skills/         # /llm-flow:<phase> entries
        ├── agents/         # @<name> subagent prompts
        ├── hooks/          # Stop hook enforces rebuild iteration cap
        └── bin/            # install-portable for non-plugin install
```

## Dependencies

- Node ≥ 20
- Provider CLIs on PATH for fan-out: `claude`, `gemini`, `codex` (any subset; `multi-model doctor` reports availability)
- Claude Code plugin support, OR a `.claude/`-aware client for portable install

## License

MIT
