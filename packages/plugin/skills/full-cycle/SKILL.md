---
name: full-cycle
description: Orchestrate the full llm-flow workflow end to end. Reads .llm-flow/config.json for phase order and iteration cap, then runs each phase with checkpoints in between.
argument-hint: <feature description or ticket id>
---

# Full Cycle

Orchestrate the llm-flow workflow end to end for the request `$ARGUMENTS`.

## Configuration

Read `.llm-flow/config.json` if it exists. Recognized fields:

```json
{
  "phases": ["analyze","plan","revise-plan","build","review-build","document"],
  "models": {
    "revise-plan": ["claude","gemini","codex"],
    "review-build": ["claude","gemini","codex"]
  },
  "maxRebuildIterations": 3
}
```

Defaults if absent:
- `phases`: `["analyze","plan","revise-plan","build","review-build","document"]`
- All available providers for both multi-model phases.
- `maxRebuildIterations`: 3.

`rebuild` is **not** a top-level phase in the list — it's the loop edge from `review-build`. To skip it, configure `maxRebuildIterations: 0`.

## Phase execution

Run the configured phases in order by invoking each as a sub-skill:

1. `/llm-flow:analyze $ARGUMENTS`  → checkpoint
2. `/llm-flow:plan` (auto-invoked next)
3. `/llm-flow:revise-plan` → checkpoint
4. `/llm-flow:build`
5. `/llm-flow:review-build` → may invoke `/llm-flow:rebuild` and loop, may checkpoint at iteration cap
6. `/llm-flow:document` → final checkpoint, commit

Custom phase names not in the canonical list are looked up as `/llm-flow:<name>` (plugin-shipped) or as a project-local skill at `.claude/skills/<name>/SKILL.md`. This is how teams insert phases like `security-review`.

## Resume

If `.llm-flow/current-task.md` already exists with completed phases checked off, ask the user:

> Detected in-progress task. Last completed phase: `<phase>`. Resume from `<next>`? (yes / restart / abort)

## Error handling

If any phase fails or the user cancels at a checkpoint, stop the orchestrator. Do not attempt to roll back. Surface the failure with options: retry the failed phase, skip to a later phase, or abort.

## Final report

When `document` completes successfully, show:

> Workflow complete.
> Commit: `<hash>`
> Branch: `<branch>`
> Sessions archived under `.llm-flow/sessions/`.
