---
name: revise-plan
description: Phase 3 of the llm-flow workflow. Run the draft plan through multi-model validators in parallel, synthesize feedback, present the revised plan to the user for approval.
---

# Revise Plan

You are running phase 3 of the llm-flow workflow.

## Inputs

- `.llm-flow/plan.md` — initial plan from `/llm-flow:plan`.
- `.llm-flow/current-task.md` — the task description.
- `.llm-flow/config.json` — optional. If `models["revise-plan"]` is set, use that subset; otherwise use all available providers.

## What to do

1. Confirm `.llm-flow/plan.md` exists. If not, direct the user to `/llm-flow:plan`.

2. Determine the provider list: read `.llm-flow/config.json`'s `models["revise-plan"]` if present; otherwise call `mcp__multi-model__list-providers` and use all of them.

3. Build a validation prompt that combines the task description, the draft plan, and instructions to identify critical issues, important issues, missing considerations, and improvements.

4. Run multi-model validation. Use **either**:
   - The MCP tool `mcp__multi-model__query` with `{ providers, prompt, sessionRoot: ".llm-flow/sessions" }`, OR
   - The Bash command:
     ```
     !`multi-model query --providers <comma-list> --prompt-file <prompt-file> --session-root .llm-flow/sessions --json`
     ```
   Capture the returned `sessionId` and `sessionDir`.

5. Delegate to the `@synthesizer` subagent. Pass it the session directory and ask for a unified validation report identifying consensus issues (issues 2+ models agree on), single-model findings (evaluated independently), disagreements, and a verdict: `APPROVE`, `NEEDS_CHANGES`, or `NEEDS_DISCUSSION`.

6. If verdict is `APPROVE`: leave `.llm-flow/plan.md` unchanged.
   If verdict is `NEEDS_CHANGES`: rewrite `.llm-flow/plan.md` to incorporate the high-confidence concerns. Save the synthesis report to `.llm-flow/plan-validation.md`.
   If verdict is `NEEDS_DISCUSSION`: leave the plan as-is and surface the flagged items to the user in step 7.

7. Mark `revise-plan` complete in `.llm-flow/current-task.md`.

8. **Checkpoint.** Present the (possibly revised) plan summary to the user and ask:

   > Approve plan? (yes / modify: <changes> / no)

   - On `yes`: invoke `/llm-flow:build`.
   - On `modify`: re-run from step 3 with the user's changes incorporated into `.llm-flow/plan.md` first.
   - On `no`: stop and ask what they'd like to change.

## Notes

- Sessions live in `.llm-flow/sessions/<sessionId>/`. Each provider's full response is saved as `<provider>.md` and `<provider>.json`.
- If a provider fails (auth, missing CLI, timeout), proceed with the rest. Surface failures to the user only if all providers fail.
