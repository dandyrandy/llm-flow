# @llm-flow/plugin — AGENTS.md

Package-level agent context. See workspace [`/AGENTS.md`](../../AGENTS.md) for repo-wide conventions.

## What this package is

A Claude Code plugin that ships the canonical llm-flow workflow:

```
analyze → plan → revise plan → build → review build → rebuild → document
```

Multi-model fan-out happens at `revise plan` (validators in parallel) and `review build` (reviewers in parallel). Each phase is its own SKILL.md; `full-cycle` is the orchestrator.

Same source tree, two install paths: as a Claude Code plugin (`.claude-plugin/plugin.json`) or as a portable bundle that drops the markdown into a target `.claude/` directory.

## Project structure

```
packages/plugin/
├── package.json                  # ships the plugin tree as an npm package
├── README.md                     # user-facing
├── AGENTS.md                     # this file (CLAUDE.md → AGENTS.md)
├── docs/
│   ├── architecture.md           # phase pipeline and what each piece does
│   ├── authoring-skills.md       # how to write a new SKILL.md
│   ├── customization.md          # config + drop-in phases + fork
│   └── hooks.md                  # Stop hook + iteration cap
├── .claude-plugin/
│   └── plugin.json               # plugin manifest
├── .mcp.json                     # registers @llm-flow/multi-model MCP
├── skills/                       # one directory per slash command
│   ├── analyze/SKILL.md
│   ├── plan/SKILL.md
│   ├── revise-plan/SKILL.md
│   ├── build/SKILL.md
│   ├── review-build/SKILL.md
│   ├── rebuild/SKILL.md
│   ├── document/SKILL.md
│   ├── full-cycle/SKILL.md       # orchestrator
│   └── new-workflow/SKILL.md     # scaffolds project-local custom phases
├── agents/                       # one .md per subagent
│   ├── explorer.md
│   ├── planner.md
│   ├── implementer.md
│   ├── reviewer.md
│   ├── synthesizer.md
│   ├── documenter.md
│   └── summarizer.md
├── hooks/
│   ├── hooks.json                # Stop hook registration
│   └── check-iteration-cap.sh    # the script (must remain +x)
└── bin/
    └── install-portable          # portable installer (must remain +x)
```

## Conventions

- **Frontmatter is mandatory on every SKILL.md.** Required: `name`, `description`. Optional: `argument-hint`, `allowed-tools`, `model`.
- **Frontmatter is mandatory on every agent.** Required: `name`, `description`. Optional: `tools`.
- **Skill names must match their directory.** `skills/foo/SKILL.md` must have `name: foo`.
- **Phase skills follow a consistent shape**: Inputs → What to do → Notes. Add a Checkpoint section if the phase pauses for the user.
- **Multi-model invocation must support both paths** (Bash CLI and MCP tool). See `revise-plan/SKILL.md` and `review-build/SKILL.md` for the canonical example.
- **Iteration state lives at `.llm-flow/sessions/build/iteration.json`.** The Stop hook reads this. Don't move it without updating the hook.

## Adding things

- **New phase skill**: see [`docs/authoring-skills.md`](./docs/authoring-skills.md). Use `/llm-flow:new-workflow <name>` for the scaffold from inside Claude Code.
- **New agent**: drop `agents/<name>.md` with frontmatter `name: <name>`, `description: …`, `tools: …`. Reference it from skills as `@<name>`.
- **New hook**: register in `hooks/hooks.json`, place the script under `hooks/`, make it executable. Use `${CLAUDE_PLUGIN_ROOT}` to reference plugin-relative paths.

## Plugin manifest cheat sheet

`.claude-plugin/plugin.json`:

```json
{
  "name": "llm-flow",            // required, kebab-case
  "version": "0.1.0",              // recommended
  "description": "...",
  "skills": "skills",              // path to skills directory
  "agents": "agents",              // path to agents directory
  "hooks": "hooks/hooks.json",     // path to hooks file
  "mcpServers": ".mcp.json"        // path to MCP server config
}
```

Skills, agents, hooks, and MCP servers can also be inlined directly in `plugin.json` instead of pointing to files; we use files for clarity.

## Things easy to forget

- **Plugin install scope.** A user-installed plugin lives under `~/.claude/plugins/cache/`. A project-installed plugin (committed to a repo's `.claude/plugins/`) is shared with the team. The portable installer is for environments without plugin support.
- **Skill namespacing.** Plugin-shipped skills are invoked as `/llm-flow:<skill>`. Project-local skills under `.claude/skills/<name>/` are invoked as `/<name>` (no prefix). The portable install prefixes everything with `llm-flow-` to avoid collisions.
- **The Stop hook only blocks if `iteration > maxRebuildIterations`** (strict greater-than). Setting `maxRebuildIterations: 0` means the first rebuild attempt blocks.
- **`peerDependencies` not `dependencies`** for `@llm-flow/multi-model`. The plugin invokes it via PATH or MCP, not via `import`.
- **Don't add a `tsconfig.json`.** This package has no TypeScript.
