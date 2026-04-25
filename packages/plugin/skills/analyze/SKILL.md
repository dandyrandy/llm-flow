---
name: analyze
description: Phase 1 of the llm-flow workflow. Map the codebase and identify the impact surface for a feature request, then pause for user approval before planning.
argument-hint: <feature description or ticket id>
---

# Analyze

You are running phase 1 of the llm-flow workflow.

## Inputs

- `$ARGUMENTS` — the feature description or ticket id the user wants implemented.
- If `.llm-flow/current-task.md` exists, prefer its contents over `$ARGUMENTS` (resume).

## What to do

1. If `.llm-flow/current-task.md` does not exist, create it with this skeleton:

   ```markdown
   # Task
   <copy of $ARGUMENTS>

   ## Phase status
   - [ ] analyze
   - [ ] plan
   - [ ] revise-plan
   - [ ] build
   - [ ] review-build
   - [ ] document
   ```

2. Delegate the codebase exploration to the `@explorer` subagent. Pass it the task text and ask for a structured exploration report covering:
   - Project structure and tech stack
   - Files and patterns relevant to this task
   - Existing tests and conventions
   - Risks, dependencies, open questions

3. Save `@explorer`'s structured report to `.llm-flow/exploration.md`.

4. Mark `analyze` complete in `.llm-flow/current-task.md`.

5. **Checkpoint.** Present the key findings to the user in 5–10 lines and ask:

   > Continue to planning? (yes / no / questions)

   Do not proceed to `/llm-flow:plan` until the user answers `yes` or explicitly approves. If they ask questions, answer them, then re-prompt.

## Notes

- Do not write or modify code in this phase.
- If the task description is unclear or you cannot find the relevant code, surface that as a question rather than guessing.
