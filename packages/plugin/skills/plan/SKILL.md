---
name: plan
description: Phase 2 of the llm-flow workflow. Produce an initial implementation plan from the analysis, then automatically advance to revise-plan for multi-model validation.
argument-hint: [optional extra context]
---

# Plan

You are running phase 2 of the llm-flow workflow.

## Inputs

- `.llm-flow/current-task.md` — the task description (must exist; if not, instruct the user to run `/llm-flow:analyze` first).
- `.llm-flow/exploration.md` — exploration report from phase 1.
- `$ARGUMENTS` — optional extra context to incorporate.

## What to do

1. Confirm both input files exist. If not, stop and direct the user to `/llm-flow:analyze`.

2. Delegate to the `@planner` subagent. Pass it the task, the exploration report, and any extra context. Ask for a step-by-step implementation plan that:
   - Breaks work into small, testable increments
   - Specifies exact files and changes
   - Includes a testing strategy
   - Calls out any user decisions still needed
   - Identifies risks and mitigations

3. Save `@planner`'s output to `.llm-flow/plan.md`.

4. Mark `plan` complete in `.llm-flow/current-task.md`.

5. Do **not** present the plan to the user yet — `/llm-flow:revise-plan` will validate it across multiple models first. Tell the user:

   > Initial plan drafted. Running multi-model validation now.

   Then automatically invoke `/llm-flow:revise-plan`.

## Notes

- Do not write or modify production code in this phase.
- Keep the plan in `.llm-flow/plan.md`. The next phase will overwrite it with a revised version after validation.
