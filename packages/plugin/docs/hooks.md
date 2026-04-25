# Hooks

The plugin registers exactly one hook: a `Stop` hook that enforces the rebuild iteration cap. Defense in depth — the skill instructions say to halt; the hook hard-fails if the LLM tries to loop past the cap anyway.

## Why this exists

The original system this plugin replaces had a half-implemented revision loop. The `IMPLEMENTATION_STATUS.md` of that codebase explicitly flagged the missing iteration cap as the top outstanding gap. The lesson: don't trust the LLM to count or to enforce caps on itself.

So we have two layers:

1. **Soft enforcement (in skills).** `/llm-flow:review-build` reads `.llm-flow/sessions/build/iteration.json` and refuses to continue past `maxRebuildIterations`.
2. **Hard enforcement (in this hook).** The `Stop` hook runs at the end of every Claude Code turn. It reads the same state and exits non-zero if the iteration count exceeds the cap. The harness, not the LLM, applies this — so the LLM cannot talk past it.

## Files

```
hooks/
├── hooks.json                  # registration
└── check-iteration-cap.sh      # the script (must be executable)
```

`hooks/hooks.json`:

```json
{
  "hooks": {
    "Stop": [
      {
        "matcher": "*",
        "hooks": [
          {
            "type": "command",
            "command": "${CLAUDE_PLUGIN_ROOT}/hooks/check-iteration-cap.sh"
          }
        ]
      }
    ]
  }
}
```

`${CLAUDE_PLUGIN_ROOT}` resolves to the plugin's installation directory at runtime.

## What the script does

1. Reads `.llm-flow/sessions/build/iteration.json` from CWD. If it doesn't exist, exits 0 (nothing to enforce — workflow not active).
2. Reads `maxRebuildIterations` from `.llm-flow/config.json` (default 3).
3. If `iteration > maxRebuildIterations`, prints a halt message to stderr and exits 2 (Claude Code interprets this as "block this stop"; the user is shown the stderr message).
4. Otherwise, exits 0.

## State contract

`/llm-flow:build` initializes the counter:

```json
{ "iteration": 0 }
```

`/llm-flow:rebuild` increments it before doing any code changes:

```json
{ "iteration": 1 }
```

`/llm-flow:review-build` reads the count and pre-checks the cap. If under the cap, the cycle continues; if at the cap, it halts with a checkpoint. The Stop hook is the backstop that catches the case where the LLM somehow advanced past the cap.

## Testing the hook

Smoke test from a directory with a fake state file:

```bash
mkdir -p /tmp/hooktest/.llm-flow/sessions/build
printf '{"iteration":5}\n'         > /tmp/hooktest/.llm-flow/sessions/build/iteration.json
printf '{"maxRebuildIterations":3}\n' > /tmp/hooktest/.llm-flow/config.json

cd /tmp/hooktest
/path/to/packages/plugin/hooks/check-iteration-cap.sh
echo "exit=$?"
# Expect:
#   llm-flow: rebuild iteration 5 exceeds maxRebuildIterations=3
#   Halting workflow. Reset .llm-flow/sessions/build/iteration.json or raise the cap to continue.
#   exit=2
```

Then under the cap:

```bash
printf '{"iteration":2}\n' > /tmp/hooktest/.llm-flow/sessions/build/iteration.json
/path/to/packages/plugin/hooks/check-iteration-cap.sh
echo "exit=$?"
# Expect: exit=0
```

## When the hook is NOT installed

The portable installer (`bin/install-portable`) does not register hooks — Claude Code's hook registration goes through the plugin manifest, not bare `.claude/` files. In portable mode the Stop hook is absent, and only the soft enforcement in `/llm-flow-review-build` is in effect. To add hard enforcement in portable installs, manually add an entry to your `.claude/settings.json`'s `hooks` field pointing at the script.

## Resetting

To resume after the hook has blocked:

```bash
# Option A: reset the counter (start the rebuild cycle from scratch)
printf '{"iteration":0}\n' > .llm-flow/sessions/build/iteration.json

# Option B: raise the cap
echo '{"maxRebuildIterations":5}' > .llm-flow/config.json

# Option C: end the workflow (just commit/abandon what you have)
```

## Adding more hooks (future)

If you need other hooks (e.g. `SessionStart` to run `multi-model doctor`, or `PostToolUse` for some action), add another entry to `hooks/hooks.json` and a corresponding script under `hooks/`. Keep one script per concern — debugging a multi-purpose hook script is unpleasant.

Supported event types include: `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `Stop`, `SubagentStop`, `Notification`, `PreCompact`, `PostCompact`, and others. See Claude Code's plugin reference for the current list.
