---
name: review-build
description: Phase 5 of the llm-flow workflow. Run multi-model parallel reviewers over the diff, synthesize findings. Halt with checkpoint if iteration cap reached.
---

# Review Build

You are running phase 5 of the llm-flow workflow.

## Inputs

- The current diff: `git diff` (or `git diff main...HEAD` if on a branch).
- `.llm-flow/plan.md` and `.llm-flow/current-task.md` for context.
- `.llm-flow/sessions/build/iteration.json` — current iteration count.
- `.llm-flow/config.json` — optional. `maxRebuildIterations` (default 3) and `models["review-build"]`.

## Iteration cap

1. Read the iteration count:

   ```bash
   !`cat .llm-flow/sessions/build/iteration.json`
   ```

2. Read `maxRebuildIterations` from `.llm-flow/config.json` (default `3`).

3. **If `iteration >= maxRebuildIterations`**, halt and present a checkpoint to the user:

   > Reached `maxRebuildIterations` iterations. Remaining issues:
   > [list]
   >
   > Options: continue / approve / abandon

   Do NOT auto-loop past the cap. The `Stop` hook will block any further `rebuild` invocations until the user has acknowledged.

## What to do (when under the cap)

1. Capture the diff to `.llm-flow/sessions/review-<n>/diff.txt` where `<n>` is the current iteration.

2. Determine the provider list: `.llm-flow/config.json`'s `models["review-build"]` if present; otherwise all available.

3. Build a review prompt: ticket context + plan + diff + instructions to find critical, important, and minor issues, with file:line references.

4. Run multi-model review (MCP `mcp__multi-model__query` or Bash `multi-model query`). Save outputs to `.llm-flow/sessions/review-<n>/`.

5. Delegate to the `@synthesizer` subagent. Ask for a unified `.llm-flow/code-review.md` covering:
   - Verdict: `APPROVED`, `CHANGES_REQUESTED`, or `BLOCKED`
   - Confidence (X/N models agree)
   - Critical, important, minor issues with file:line and the model(s) that flagged each
   - Disagreements between models

6. **If verdict is APPROVED**: mark `review-build` complete in `current-task.md` and invoke `/llm-flow:document`.
   **If verdict is CHANGES_REQUESTED or BLOCKED**: invoke `/llm-flow:rebuild`.

## Notes

- The iteration counter is bumped by `/llm-flow:rebuild`, not here. This skill just enforces the cap.
- Sessions are kept indexed by `<n>` so the user can audit each iteration's review.
