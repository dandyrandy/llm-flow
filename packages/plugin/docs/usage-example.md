# Usage example: adding llm-flow to an existing repo

Walks through dropping llm-flow into a real project and running the workflow on a small feature. Every step includes the expected file-system state so you can verify you're on track.

## Assumptions

- You have an existing project at `~/projects/my-service/`.
- Node ≥ 20, git, and Claude Code are installed.
- At least one provider CLI (`claude`, `gemini`, `codex`) is on your PATH and authenticated.

## Step 1 — Install the multi-model CLI

Pre-publication (from this monorepo, during local dev):

```bash
cd ~/projects/llm-flow
npm run build
npm link --workspace @llm-flow/multi-model
```

Post-publication (once @llm-flow/multi-model is on npm):

```bash
npm install -g @llm-flow/multi-model
```

Verify:

```bash
multi-model doctor
# ok   claude  (claude)
# ok   gemini  (gemini)
# ok   codex   (codex)
```

Any `MISSING` entry means that provider CLI isn't on your PATH or isn't authed. The workflow still runs with a subset — but fan-out has more value the more models you have.

## Step 2 — Install the plugin

Pick one of two paths.

### Path A — Plugin mode (recommended)

```bash
cd ~/projects/my-service
# Local development (points Claude Code at your working copy of the plugin):
claude --plugin-dir ~/projects/llm-flow/packages/plugin

# Once published to a git host or marketplace:
claude plugin install https://github.com/<you>/llm-flow
```

With a plugin install, skills are namespaced `/llm-flow:<phase>` and the Stop hook + MCP server register automatically.

### Path B — Portable mode (for older Claude Code or other agent tools)

```bash
cd ~/projects/my-service
~/projects/llm-flow/packages/plugin/bin/install-portable --project .
```

This copies the skills and agents into `~/projects/my-service/.claude/` with the `llm-flow-` prefix. Skills become `/llm-flow-<phase>` (note the hyphen, not colon). The Stop hook is NOT auto-installed in this mode — see `docs/hooks.md` for manual wiring.

From here on, this walkthrough uses the plugin-mode form (`/llm-flow:<phase>`). For portable, replace the colon with a hyphen.

## Step 3 — (Optional) Create `.llm-flow/config.json`

If you want to customize, drop a config file at the repo root. Example with a tighter rebuild cap and only two validators:

```bash
mkdir -p .llm-flow
cat > .llm-flow/config.json <<'EOF'
{
  "models": {
    "revise-plan":  ["claude", "gemini"],
    "review-build": ["claude", "gemini", "codex"]
  },
  "maxRebuildIterations": 2
}
EOF
```

Also add `.llm-flow/` to your `.gitignore` unless you want session artifacts checked in:

```bash
echo ".llm-flow/" >> .gitignore
```

## Step 4 — Launch Claude Code in the repo

```bash
cd ~/projects/my-service
claude --plugin-dir ~/projects/llm-flow/packages/plugin
```

Inside Claude Code, confirm the plugin is loaded:

```
/plugins
# Expect: llm-flow  enabled
```

## Step 5 — Run the full cycle

```
/llm-flow:full-cycle "Add a /healthz endpoint that returns {status:'ok'} with a 200 response, plus a unit test"
```

What to expect, phase by phase:

### Phase 1 — analyze

Claude creates `.llm-flow/current-task.md`, delegates to `@explorer`, writes `.llm-flow/exploration.md`, then pauses:

```
Exploration complete. Key findings:
- Express app at src/server.ts; routes registered in src/routes/
- Test setup uses vitest; tests co-located as *.test.ts
- No existing health endpoint found
- ...

Continue to planning? (yes / no / questions)
```

Respond with `yes`.

```
~/projects/my-service/
└── .llm-flow/
    ├── current-task.md       # your feature request + phase checklist
    └── exploration.md        # @explorer's structured report
```

### Phase 2 — plan (automatic)

No prompt; claude drafts the plan, writes `.llm-flow/plan.md`, then auto-advances to revise-plan.

### Phase 3 — revise-plan

Multi-model validation. You'll see:

```
[invoking multi-model: providers=claude,gemini, session=2026-04-17_14-03-22_a3f1c9]
```

Artifacts appear under `.llm-flow/sessions/<id>/`:

```
.llm-flow/sessions/2026-04-17_14-03-22_a3f1c9/
├── prompt.txt
├── claude.md      claude.json
├── gemini.md      gemini.json
└── metadata.json
```

`@synthesizer` merges them into a validation report, rewrites `.llm-flow/plan.md` if there were consensus concerns, and pauses:

```
Plan validation: APPROVE (2/2 models agree)
Summary: Plan is sound. Minor suggestion from Gemini to add test for non-JSON Accept header.

Approve plan? (yes / modify: <changes> / no)
```

Respond with `yes`.

### Phase 4 — build (automatic after approval)

`@implementer` executes the plan. You'll see progress updates like:

```
✅ Step 1.1: Created src/routes/healthz.ts
   - Files: src/routes/healthz.ts
   - Verified: file written
✅ Step 1.2: Registered route in src/server.ts
...
✅ All phases complete. Tests pass, lint clean.
```

Iteration counter is initialized:

```
.llm-flow/sessions/build/iteration.json   {"iteration":0}
```

### Phase 5 — review-build (automatic after build)

Second multi-model fan-out, this time with review prompts and the diff:

```
.llm-flow/sessions/review-0/
├── diff.txt
├── prompt.txt
├── claude.md      claude.json
├── gemini.md      gemini.json
├── codex.md       codex.json
└── metadata.json
```

`@synthesizer` writes `.llm-flow/code-review.md`:

```
# Code Review
Verdict: APPROVED (3/3 models agree)
Summary: Endpoint is correct; test covers the happy path.
```

On APPROVED, the workflow auto-advances to document. On CHANGES_REQUESTED it auto-invokes `/llm-flow:rebuild`, which increments the iteration counter and loops back to review-build. The Stop hook hard-fails if the counter ever exceeds `maxRebuildIterations`.

### Phase 6 — document

`@documenter` audits docs and updates anything that mentions routes or endpoints. `@summarizer` writes `.llm-flow/summary.md` and drafts `.llm-flow/commit-message.txt`. Final checkpoint:

```
Approve documentation and commit?
- yes / commit  → create the commit
- edit: <changes> → modify the commit message
- no            → cancel
```

Respond with `yes`. The commit is created:

```
[main abc1234] feat(api): add /healthz endpoint returning 200 OK
 3 files changed, 32 insertions(+)
```

## Step 6 — Inspect the artifacts

After completion:

```bash
ls .llm-flow/
# current-task.md    exploration.md    plan.md    code-review.md
# summary.md         commit-message.txt    sessions/

ls .llm-flow/sessions/
# 2026-04-17_14-03-22_a3f1c9/    (revise-plan)
# review-0/                      (review-build, iteration 0)
# build/                         (iteration counter)

git log -1 --stat
# shows your commit and changed files
```

If you want to preserve the session for a PR description, tar it up:

```bash
tar -czf healthz-feature.llm-flow.tgz .llm-flow/
```

## Running individual phases

You don't have to use `full-cycle`. Phases stand alone:

```
/llm-flow:analyze "refactor auth middleware"
/llm-flow:plan
/llm-flow:revise-plan
# inspect .llm-flow/plan.md, decide manually whether to build
/llm-flow:build
/llm-flow:review-build
```

This is useful when you want manual control between phases or when you're iterating on just the plan.

## Iterating on the plan without rebuilding

If `revise-plan` comes back with `NEEDS_DISCUSSION` and you disagree:

```
modify: use zod for input validation instead of the custom validator
```

The skill incorporates your changes into `.llm-flow/plan.md` and re-runs validation.

## Forcing a rebuild-cap test

To confirm the Stop hook catches runaway loops:

```bash
# Before launching Claude Code
echo '{"maxRebuildIterations":0}' > .llm-flow/config.json
```

Run the workflow. The first time `review-build` requests changes, the workflow halts with a checkpoint. If the LLM tries to call `rebuild` anyway, the Stop hook exits 2 and you'll see:

```
llm-flow: rebuild iteration 1 exceeds maxRebuildIterations=0
Halting workflow. Reset .llm-flow/sessions/build/iteration.json or raise the cap to continue.
```

Reset `.llm-flow/sessions/build/iteration.json` (back to `{"iteration":0}`) or raise the cap to resume.

## Adding a custom phase

Say you want a `security-review` phase between `build` and `review-build`:

```
/llm-flow:new-workflow security-review
```

This scaffolds `.claude/skills/security-review/SKILL.md`. Edit it to suit (model the body on `review-build/SKILL.md` — the pattern for multi-model fan-out is the same). Then add it to the phase list:

```json
{
  "phases": ["analyze","plan","revise-plan","build","security-review","review-build","document"]
}
```

The next `full-cycle` invocation runs your custom phase in the right slot. See [`customization.md`](./customization.md) for the full story.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `multi-model doctor` shows MISSING for all providers | Not on PATH | `which claude`, `which gemini`, `which codex` — install/auth the ones you want |
| `/llm-flow:full-cycle` not recognized | Plugin not loaded | `/plugins` in Claude Code — should show `llm-flow  enabled`; if not, relaunch with `--plugin-dir` |
| MCP tool `mcp__multi-model__query` not found | Plugin's `.mcp.json` didn't register | Check `claude logs` for MCP startup errors; falls back to Bash `multi-model query` |
| Workflow won't advance past a checkpoint | LLM is being cautious | Respond explicitly with `yes` or `approve` — ambiguous responses are treated as "wait" |
| Rebuild loop keeps running past the cap | You're in portable mode without the Stop hook | Plugin mode registers it automatically; portable mode needs manual wiring (see `docs/hooks.md`) |
