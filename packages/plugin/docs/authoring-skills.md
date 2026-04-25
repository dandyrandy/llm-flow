# Authoring skills

A skill is a slash command. In this plugin every phase is a skill. Custom phases authored by a team are also skills.

## Anatomy

```
skills/
└── my-phase/
    └── SKILL.md
```

```markdown
---
name: my-phase                                      # required, must match dir
description: One-line description of what this does. # required
argument-hint: <thing>                              # optional, shown to user
---

# My Phase

<body — instructions Claude Code follows>
```

### Required frontmatter

| Field | Notes |
|---|---|
| `name` | Lowercase, dash-separated. Must match the directory name. |
| `description` | One sentence. Claude Code uses this in `/help` listings and when deciding whether to suggest the skill. Be specific. |

### Optional frontmatter

| Field | Notes |
|---|---|
| `argument-hint` | What `$ARGUMENTS` is for. Shown to the user. |
| `allowed-tools` | List of tools the skill is pre-authorized for (e.g. `Bash(git *)`). Plugin-bundled MCP tools don't need allowlisting. |
| `model` | Override the model. Rarely needed. |
| `disable-model-invocation` | Set to `true` if only humans should invoke this. |

## Body conventions

For phase skills in this plugin we use a consistent structure:

```markdown
# <Title>

<one-paragraph what this phase does>

## Inputs
- <files this phase reads>
- <prior-phase outputs it depends on>

## What to do
1. <step 1>
2. <step 2>
3. ...

## Checkpoint  (only if the phase pauses for the user)
> <prompt to user>

## Notes
<anything else>
```

This matches the canonical seven phases. Custom phases should follow the same shape so the orchestrator and synthesizer behave consistently.

## Referencing user input

Use `$ARGUMENTS` for the full argument string passed after the slash command:

```markdown
/llm-flow:analyze "add a /healthz endpoint"
```

In `analyze/SKILL.md`:

```markdown
The user wants: $ARGUMENTS
```

For positional args, use `$0`, `$1`, etc.

## Inline shell commands

Two patterns:

- ` !`command`` — runs the command before the skill is sent to Claude. The output replaces the placeholder. Use for context-gathering you want the LLM to see.
- Within `What to do`, write the command in a fenced bash block as part of the instructions and let Claude execute it via the Bash tool. Use this when the command's outcome should drive the next step.

## Delegating to subagents

`@<agent-name>` in the skill body. Pass the agent the inputs it needs:

```markdown
Delegate to `@explorer`. Pass it the task description and ask for a structured exploration report covering:
- Project structure and tech stack
- Files relevant to this task
- ...
```

Subagents are defined in `agents/<name>.md`. See [`architecture.md`](./architecture.md#subagents-agentsnamemd) for the list.

## Multi-model fan-out

If your phase needs multi-model consultation, follow the pattern in `revise-plan/SKILL.md` or `review-build/SKILL.md`:

1. Determine providers from `.llm-flow/config.json` (with all-available as the default).
2. Build a prompt and write it to a file.
3. Invoke `mcp__multi-model__query` (preferred) or `multi-model query` (fallback).
4. Capture the returned `sessionId` / `sessionDir`.
5. Delegate to `@synthesizer` with the session directory.

Always support both invocation paths (MCP and Bash) to keep the skill portable across environments.

## Checkpoints

Phases that need user approval pause with a checkpoint:

```markdown
## Checkpoint

> Continue to planning? (yes / no / questions)

Do not proceed to `/llm-flow:plan` until the user answers `yes` or explicitly approves.
```

Be explicit about what counts as approval. The LLM should not auto-advance on ambiguous responses.

## Naming

- `name` is lowercase-kebab-case.
- The skill is invoked as `/<plugin-name>:<skill-name>`. For this plugin: `/llm-flow:my-phase`.
- For project-local skills (under `.claude/skills/<name>/`), the namespace is dropped: `/<skill-name>`.
- The portable installer prefixes everything with `llm-flow-` to avoid collisions.

## Testing a new skill locally

1. Add `skills/my-phase/SKILL.md`.
2. From a sample project, run `claude --plugin-dir /path/to/packages/plugin`.
3. Inside Claude Code, type `/llm-flow:my-phase ...`.

Edit-and-reload: in modern Claude Code, run `/reload-plugins` after edits. Or restart the session.

## When to NOT add a skill

- If the work fits inside an existing phase. Don't proliferate phases.
- If the work is a one-off — just ask the LLM directly.
- If the work belongs to a subagent's role rather than a user-invokable command.

## Custom phases in `/llm-flow:full-cycle`

To make `full-cycle` include a custom phase, add the phase name to `.llm-flow/config.json`:

```json
{
  "phases": ["analyze","plan","revise-plan","build","security-review","review-build","document"]
}
```

The orchestrator looks up each phase name as `/llm-flow:<name>` first, then `.claude/skills/<name>/SKILL.md`. Use the `new-workflow` skill (`/llm-flow:new-workflow security-review`) to scaffold the file in the right place.
