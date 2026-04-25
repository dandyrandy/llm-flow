---
name: rebuild
description: Phase 6 of the llm-flow workflow. Address the latest review feedback, increment the iteration counter, then loop back to review-build.
---

# Rebuild

You are running phase 6 of the llm-flow workflow. This phase handles the rebuild iteration loop.

## Inputs

- `.llm-flow/code-review.md` — synthesized review from the most recent `/llm-flow:review-build`.
- `.llm-flow/sessions/build/iteration.json` — current iteration count.
- `.llm-flow/config.json` — `maxRebuildIterations` (default 3).

## Iteration counter (must run before any code changes)

1. Read the current count:

   ```bash
   !`cat .llm-flow/sessions/build/iteration.json`
   ```

2. Increment it and write back. The Stop hook will hard-fail the session if the new count exceeds `maxRebuildIterations`, so do this honestly.

   ```bash
   !`node -e "const fs=require('fs');const p='.llm-flow/sessions/build/iteration.json';const s=JSON.parse(fs.readFileSync(p,'utf8'));s.iteration=(s.iteration||0)+1;fs.writeFileSync(p, JSON.stringify(s)+'\n')"`
   ```

## What to do

1. Read `.llm-flow/code-review.md` for the issues to address.

2. Delegate to `@planner` for a brief remediation plan that categorizes each issue (critical / important / minor) and decides per-issue: address now, defer with reason, or reject with reason.

3. Present the remediation plan briefly to the user (1-line summary per issue, no checkpoint required for normal cycles).

4. Delegate to `@implementer` to apply the fixes. Same rules as `/llm-flow:build`: follow the plan, run tests, stop on blockers.

5. Once fixes are applied, automatically invoke `/llm-flow:review-build` to re-review.

## Notes

- Do **not** advance past the iteration cap on your own. `/llm-flow:review-build` enforces the checkpoint and the Stop hook is the backstop.
- If `@implementer` cannot resolve a critical issue (architectural conflict, missing context), surface it to the user immediately.
