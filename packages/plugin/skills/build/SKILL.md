---
name: build
description: Phase 4 of the llm-flow workflow. Execute the approved plan, then advance to review-build.
---

# Build

You are running phase 4 of the llm-flow workflow.

## Inputs

- `.llm-flow/plan.md` — the approved plan.
- `.llm-flow/current-task.md` — the task and phase status.

## What to do

1. Confirm `.llm-flow/plan.md` exists and `revise-plan` is marked complete in `current-task.md`. If not, direct the user back to the appropriate phase.

2. Initialize the rebuild iteration counter so `/llm-flow:rebuild` can find it later:

   ```bash
   !`mkdir -p .llm-flow/sessions/build && printf '{"iteration":0}\n' > .llm-flow/sessions/build/iteration.json`
   ```

3. Delegate to the `@implementer` subagent. Pass it the contents of `.llm-flow/plan.md` and instruct it to:
   - Follow the plan precisely, step by step
   - Run tests/lint after each phase
   - Stop and report if it hits an unexpected blocker
   - Report progress after each significant step

4. Once `@implementer` is done, run the project's verification commands if obvious (`npm test`, `npm run typecheck`, etc.). Capture pass/fail.

5. Mark `build` complete in `.llm-flow/current-task.md`.

6. Tell the user:

   > Build complete. Running multi-model code review now.

   Then automatically invoke `/llm-flow:review-build`.

## Notes

- If `@implementer` reports an unrecoverable blocker mid-build, stop and present the blocker to the user with options: revise plan (`/llm-flow:revise-plan`), abandon, or provide guidance.
