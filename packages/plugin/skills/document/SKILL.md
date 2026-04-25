---
name: document
description: Phase 7 (final) of the llm-flow workflow. Update docs, generate a summary, draft a commit, and pause for final user approval before committing.
---

# Document

You are running phase 7 (final) of the llm-flow workflow.

## Inputs

- `.llm-flow/current-task.md`, `.llm-flow/plan.md`, `.llm-flow/code-review.md`.
- `git diff main...HEAD` (or `git diff` if not on a branch).

## What to do

1. Delegate to `@documenter`:
   - List changed files: `git diff --name-only` (vs main if on a branch).
   - Audit which docs need updates (README.md, docs/, AGENTS.md, inline comments, API docs).
   - Update affected docs.
   - Stage doc changes: `git add <doc files>`.

2. Delegate to `@summarizer` to produce a changes summary covering: what changed and why, files modified, key technical decisions, testing status, anything needing user attention. Save to `.llm-flow/summary.md`.

3. Delegate to `@summarizer` to draft a conventional-commits message based on the summary. Save to `.llm-flow/commit-message.txt`.

4. **Final checkpoint.** Present both the summary and the proposed commit message to the user:

   > Approve documentation and commit?
   > - yes / commit  → create the commit
   > - edit: <changes> → modify the commit message
   > - no            → cancel

5. On approval, create the commit:

   ```bash
   !`git commit -F .llm-flow/commit-message.txt`
   ```

6. Mark `document` complete in `.llm-flow/current-task.md` and announce completion with the commit hash.

## Notes

- Do not push automatically. The user pushes/PRs on their own.
- If the working tree has unrelated changes, confirm with the user before staging anything beyond the doc files and the build's diff.
