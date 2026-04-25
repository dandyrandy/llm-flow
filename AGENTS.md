# llm-flow — AGENTS.md

Workspace-level agent context. Per-package details live in each `packages/*/AGENTS.md`.

## What this repo is

Two npm packages in one workspace, replacing an older two-project tangle:

- [`packages/multi-model/`](./packages/multi-model) → `@llm-flow/multi-model`. Run a prompt against multiple AI provider CLIs in parallel. Ships as a CLI binary AND an MCP server, backed by the same library core.
- [`packages/plugin/`](./packages/plugin) → `@llm-flow/plugin`. A Claude Code plugin that ships the canonical **analyze → plan → revise → build → review → rebuild → document** workflow. Also distributable as a portable bundle into bare `.claude/` directories.

The multi-model package is the only "real code" in the repo — the plugin is mostly markdown plus a Stop hook script and an installer.

## Setup

```bash
npm install        # installs workspace deps for both packages
npm run build      # builds @llm-flow/multi-model (plugin has no build step)
npm run typecheck  # tsc --noEmit across workspaces
```

Node ≥ 20 required.

## Project structure

```
llm-flow/
├── package.json                # workspace root
├── README.md
├── AGENTS.md  ← (this file; CLAUDE.md is a symlink to it)
└── packages/
    ├── multi-model/            # see packages/multi-model/AGENTS.md
    └── plugin/                 # see packages/plugin/AGENTS.md
```

## Conventions across the workspace

- **TypeScript only** in `multi-model`. Strict mode, ESM (`"type": "module"`), `NodeNext` resolution.
- **Markdown only** in `plugin/skills/` and `plugin/agents/`. YAML frontmatter on every SKILL.md and agent file.
- No build-step dependency between packages. `plugin` depends on `@llm-flow/multi-model` at *runtime* (via the user's PATH or the MCP server registration), not at TypeScript-compile time.
- Default to writing no comments. Add one only when WHY is non-obvious. See [`docs/style.md`](./docs/style.md) — wait, this is one place where the rule lives in this file: don't add comments that restate WHAT; never write multi-paragraph docstrings.

## Where to read next

- New to the repo: [`README.md`](./README.md), then `packages/plugin/AGENTS.md`, then `packages/multi-model/AGENTS.md`.
- Adding a workflow phase: [`packages/plugin/docs/authoring-skills.md`](./packages/plugin/docs/authoring-skills.md).
- Adding a new model provider: [`packages/multi-model/docs/providers.md`](./packages/multi-model/docs/providers.md).
- Customizing the workflow for a project: [`packages/plugin/docs/customization.md`](./packages/plugin/docs/customization.md).

## AGENTS.md vs CLAUDE.md

We use the `AGENTS.md` convention as the canonical agent-context file (so any agent tool — Claude Code, Cursor, Aider, etc. — can find it). `CLAUDE.md` is a symlink to `AGENTS.md` so Claude Code's older convention also works. Edit `AGENTS.md`; never edit `CLAUDE.md` directly.

To verify: `ls -l CLAUDE.md` should show `CLAUDE.md -> AGENTS.md`.

## Gotchas

- **The plugin is a workspace package, but it's not a TypeScript package.** Don't add a `tsconfig.json` to it. Its "build" is just shipping the directory.
- **`@llm-flow/plugin` declares `@llm-flow/multi-model` as a `peerDependency`, not a runtime `dependency`.** That's intentional — the plugin invokes multi-model via PATH or MCP, not via `import`. Do not change this without thinking about what plugin consumers expect.
- **The Stop hook (`packages/plugin/hooks/check-iteration-cap.sh`) must remain executable.** If you regenerate the plugin tree, run `chmod +x` on the hook script.
