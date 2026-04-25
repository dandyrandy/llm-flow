---
name: new-workflow
description: Scaffold a project-local custom phase or workflow. Creates a SKILL.md skeleton under .claude/skills/<name>/ that the llm-flow orchestrator can pick up.
argument-hint: <skill-name>
---

# New Workflow Phase

Scaffold a project-local custom skill that `/llm-flow:full-cycle` can include in its phase list.

## What you'll create

`.claude/skills/$ARGUMENTS/SKILL.md` — a phase skill skeleton with frontmatter, inputs, and a checkpoint structure consistent with the canonical phases.

If `$ARGUMENTS` is empty, ask the user for the skill name.

## Steps

1. Validate the name: lowercase, dash-separated, alphanumeric (no spaces).

2. Refuse if the file already exists; ask the user to pick a different name or `rm` the existing one first.

3. Create `.claude/skills/$ARGUMENTS/SKILL.md` with the following template:

   ```markdown
   ---
   name: $ARGUMENTS
   description: <one-line description of what this phase does>
   ---

   # <Title>

   <What this phase does, briefly.>

   ## Inputs
   - <files this phase reads>
   - <prior-phase outputs it depends on>

   ## What to do
   1. <step 1>
   2. <step 2>
   3. ...

   ## Checkpoint (optional)
   > <prompt to user, if this phase needs explicit approval>

   ## Notes
   <anything else>
   ```

4. Tell the user how to wire it in:

   > To include this phase in `/llm-flow:full-cycle`, add `"$ARGUMENTS"` to the `phases` array in `.llm-flow/config.json`.

5. Print the path of the new file so the user can open and edit it.

## Notes

- Project-local skills override plugin-shipped skills with the same name. Avoid name collisions with the canonical seven phases unless you intend to override.
- Skills outside the llm-flow flow can also be useful — this scaffolder isn't only for `full-cycle` phases.
