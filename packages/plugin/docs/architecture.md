# Architecture — `@llm-flow/plugin`

The plugin has no runtime code (one Stop-hook script and one installer aside). It's a directory of markdown files Claude Code reads as skills (slash commands) and subagents.

## Phase pipeline

```
                                          ┌─────────────────┐
                                          │  USER REQUEST   │
                                          └────────┬────────┘
                                                   │
                                          ┌────────▼────────┐
                                          │   /analyze      │  → @explorer
                                          └────────┬────────┘
                                            (CHECKPOINT 1)
                                                   │
                                          ┌────────▼────────┐
                                          │   /plan         │  → @planner
                                          └────────┬────────┘
                                                   │ (auto)
                                          ┌────────▼────────┐
                                          │   /revise-plan  │  → multi-model + @synthesizer
                                          └────────┬────────┘
                                            (CHECKPOINT 2)
                                                   │
                                          ┌────────▼────────┐
                                          │   /build        │  → @implementer
                                          └────────┬────────┘
                                                   │
                                          ┌────────▼────────┐
                       ┌──────────────────►   /review-build │  → multi-model + @synthesizer
                       │                  └────────┬────────┘
                       │                           │
                       │                  ┌────────┴────────┐
                       │      CHANGES_REQUESTED      APPROVED
                       │                  │                 │
                       │         ┌────────▼────────┐        │
                       │         │   /rebuild      │        │
                       │         │  iter++ &       │        │
                       │         │  cap-checked    │        │
                       │         └────────┬────────┘        │
                       └──────────────────┘                 │
                                            (CHECKPOINT 3 at iter ≥ cap)
                                                   │
                                          ┌────────▼────────┐
                                          │   /document     │  → @documenter, @summarizer
                                          └────────┬────────┘
                                            (CHECKPOINT 4)
                                                   │
                                                COMMIT
```

## Components

### Skills (`skills/<name>/SKILL.md`)

User-facing slash commands. Each is a markdown file with YAML frontmatter (`name`, `description`, optionally `argument-hint`). The body is instructions Claude Code follows when the command is invoked.

The seven canonical phases plus two utilities:

- `analyze`, `plan`, `revise-plan`, `build`, `review-build`, `rebuild`, `document` — phases.
- `full-cycle` — orchestrator. Reads `.llm-flow/config.json` and runs phases in order.
- `new-workflow` — scaffolds a project-local custom phase.

### Subagents (`agents/<name>.md`)

Specialized roles a skill delegates to. Each has frontmatter (`name`, `description`, optionally `tools`). The body is the system prompt for that subagent.

- `explorer` — codebase exploration.
- `planner` — implementation plans and remediation plans.
- `implementer` — executes plans.
- `reviewer` — single-model code review (used outside multi-model contexts).
- `synthesizer` — merges multi-model outputs into one report.
- `documenter` — updates docs.
- `summarizer` — change summaries and commit messages.

### Multi-model integration

Skills `revise-plan` and `review-build` invoke `@llm-flow/multi-model` to fan out a prompt across providers in parallel, then delegate synthesis to `@synthesizer`. Two equivalent invocation paths are supported:

- **Bash**: `!`multi-model query --providers ... --prompt-file ... --session-root .llm-flow/sessions``
- **MCP**: `mcp__multi-model__query` with structured args.

Both write the same on-disk artifacts at `.llm-flow/sessions/<id>/` and return the same data.

### Stop hook (`hooks/check-iteration-cap.sh`)

Defense in depth for the rebuild loop. The skill instructions say "halt at iteration ≥ cap"; the hook is the backstop that hard-fails if the LLM tries to loop past the cap anyway. See [`hooks.md`](./hooks.md).

### MCP server registration (`.mcp.json`)

Registers the `multi-model` MCP server. Auto-started when the plugin loads. The server runs `npx -y --package=@llm-flow/multi-model multi-model mcp`.

## Workflow state on disk

All per-task state is under `.llm-flow/` at the project root:

```
.llm-flow/
├── current-task.md            # task description + phase status checklist
├── exploration.md             # output of /analyze
├── plan.md                    # current plan (overwritten by /revise-plan)
├── plan-validation.md         # only present if revise-plan rewrote the plan
├── code-review.md             # synthesized review (overwritten each /review-build)
├── summary.md                 # output of /document
├── commit-message.txt         # used by /document
├── config.json                # optional team configuration
└── sessions/
    ├── build/iteration.json   # rebuild iteration counter; the Stop hook reads this
    ├── <session-id-1>/        # one dir per multi-model fan-out
    │   ├── prompt.txt
    │   ├── claude.{md,json}
    │   ├── gemini.{md,json}
    │   ├── codex.{md,json}
    │   └── metadata.json
    └── <session-id-2>/...
```

The convention is to gitignore `.llm-flow/`. Sessions can be exported (tar) for sharing in PR descriptions if needed.

## Why a plugin (and not just a script)

- **Distribution**: `claude plugin install <git-url>` for users; commit to `.claude/plugins/` for teams. No bespoke installer needed for the common path.
- **Namespacing**: skills are exposed as `/llm-flow:<name>`, avoiding collisions with project-local skills.
- **Hooks and MCP servers** can be bundled and registered atomically with the skills that depend on them.
- **Versioning** is handled by the plugin manifest, separate from the project's own dependencies.

The portable bundle (`bin/install-portable`) exists for non-plugin clients but is the secondary path.

## Why prose-driven, not code-driven

The original system this replaces had a TypeScript phase engine with durable state, async controllers, and persisted runs. That existed because the entry point was non-interactive (Linear webhooks). In a Claude Code session, the conversation is the durable state and the LLM is the orchestrator. Phases are markdown so they're trivially editable, version-controllable as text, and don't require a build step or a node runtime to ship.

Loop reliability — the historical weak spot of prose-driven workflows — is addressed by file-backed iteration state and a hard Stop-hook backstop, not by trusting the LLM to count.
