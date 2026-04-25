# Customization

Three layers, in increasing weight. Most teams stop at layer 1.

## Layer 1: `.llm-flow/config.json`

Drop this file at the project root. All fields are optional; defaults are sensible.

```json
{
  "phases": ["analyze","plan","revise-plan","build","review-build","document"],
  "models": {
    "revise-plan":  ["claude","gemini","codex"],
    "review-build": ["claude","gemini","codex"]
  },
  "maxRebuildIterations": 3
}
```

### Fields

| Field | Default | Notes |
|---|---|---|
| `phases` | The canonical seven phases | An array of phase names in execution order. The orchestrator runs them in sequence. To skip `document`, omit it. To reorder, swap them. To add custom phases, see Layer 2. |
| `models` | All available providers | Per-phase provider subsets for the phases that fan out (`revise-plan` and `review-build`). If a phase isn't listed, all available providers are used. |
| `maxRebuildIterations` | `3` | Hard cap on the rebuild loop. Enforced by the Stop hook. Set to `0` to disable the rebuild loop entirely. |

### Examples

**Skip the document phase (e.g. you commit manually):**

```json
{ "phases": ["analyze","plan","revise-plan","build","review-build"] }
```

**Use only Claude and Gemini for plan validation, all three for code review:**

```json
{
  "models": {
    "revise-plan":  ["claude","gemini"],
    "review-build": ["claude","gemini","codex"]
  }
}
```

**Tighter rebuild loop (only one auto-iteration):**

```json
{ "maxRebuildIterations": 1 }
```

## Layer 2: drop-in custom phases

Project-local skills live under `.claude/skills/<name>/SKILL.md`. The orchestrator can include them in the `phases` array by name.

### Quick path: scaffold one

From inside Claude Code:

```
/llm-flow:new-workflow security-review
```

This creates `.claude/skills/security-review/SKILL.md` with a phase-shaped skeleton. Edit it, then add `"security-review"` to your `.llm-flow/config.json` `phases` list at the position you want.

### Manual path

`.claude/skills/security-review/SKILL.md`:

```markdown
---
name: security-review
description: Run a security-focused review pass over the diff before code review.
---

# Security Review

## Inputs
- The current diff: `git diff main...HEAD`
- `.llm-flow/plan.md` for context

## What to do
1. Build a prompt focused on security: input validation, auth, secrets, injection vectors.
2. Run multi-model fan-out (see /llm-flow:review-build for the pattern).
3. Delegate to `@synthesizer` for a unified report → `.llm-flow/security-review.md`.
4. If critical security issues found, halt with a checkpoint.
```

Then in `.llm-flow/config.json`:

```json
{
  "phases": ["analyze","plan","revise-plan","build","security-review","review-build","document"]
}
```

The orchestrator will invoke `/llm-flow:security-review` (plugin namespace) first, then fall back to `.claude/skills/security-review/SKILL.md` (project-local). Project-local wins on name collision.

### Subagents for custom phases

If your custom phase delegates to a subagent that doesn't exist yet, drop a corresponding `.claude/agents/<name>.md` with frontmatter (`name`, `description`, `tools`).

## Layer 3: fork the plugin

For fundamental topology changes — different orchestrator semantics, different state-file layout, different multi-model invocation pattern — fork the plugin. Track upstream via git; merge updates manually.

This is the rare case. Most "I want to do something different" requests are solved by Layer 1 or 2.

## Per-user vs per-team customization

| Want | Where |
|---|---|
| A personal phase across all projects | Plugin install at user scope, customize via your home dir or your own user-scope plugin |
| A team standard for a project | `.llm-flow/config.json` committed to the repo + `.claude/skills/` committed to the repo |
| Per-project deviation from team standard | `.llm-flow/config.json` is the right knob; commit it |
| Per-developer override on a shared project | Don't. If it's worth doing, it's worth standardizing |

## Verifying customization

After editing `.llm-flow/config.json` or adding a `.claude/skills/<name>/`, run:

```
/llm-flow:full-cycle "<test feature>"
```

The orchestrator will print the resolved phase list before starting. If it doesn't show your custom phase, check that the name in `phases` exactly matches the skill's `name` frontmatter.

## What you cannot customize

- The Stop hook's iteration-cap enforcement. If you want different behavior, remove the hook (don't fork it). The hook is unconditional — it does not read any "skip enforcement" flag, by design.
- The session directory layout (`.llm-flow/sessions/<id>/`). The synthesizer agent and downstream phases all assume this structure.
- The frontmatter contract on skills and agents. Claude Code reads these; non-conforming files are silently ignored.
