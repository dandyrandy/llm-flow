#!/usr/bin/env bash
# Stop hook for the llm-flow plugin.
#
# Hard-fails if the rebuild iteration counter has exceeded the configured cap.
# This is the backstop preventing the LLM from looping past the limit even if
# the SKILL.md instructions are misread or ignored.
#
# Reads:
#   .llm-flow/sessions/build/iteration.json   {"iteration":N}
#   .llm-flow/config.json                     {"maxRebuildIterations":N}  (optional, default 3)
#
# Exit codes:
#   0 — fine, allow stop
#   2 — block stop (per Claude Code Stop-hook protocol)
#
# All paths are relative to CWD (project root).

set -u

ITER_FILE=".llm-flow/sessions/build/iteration.json"
CONFIG_FILE=".llm-flow/config.json"

# No iteration file → nothing to enforce.
if [[ ! -f "$ITER_FILE" ]]; then
  exit 0
fi

iteration=$(node -e "
  try { const s = JSON.parse(require('fs').readFileSync('$ITER_FILE','utf8'));
        process.stdout.write(String(s.iteration ?? 0)); }
  catch { process.stdout.write('0'); }
" 2>/dev/null)

cap=3
if [[ -f "$CONFIG_FILE" ]]; then
  cap=$(node -e "
    try { const c = JSON.parse(require('fs').readFileSync('$CONFIG_FILE','utf8'));
          process.stdout.write(String(c.maxRebuildIterations ?? 3)); }
    catch { process.stdout.write('3'); }
  " 2>/dev/null)
fi

if [[ "$iteration" -gt "$cap" ]]; then
  echo "llm-flow: rebuild iteration $iteration exceeds maxRebuildIterations=$cap" >&2
  echo "Halting workflow. Reset .llm-flow/sessions/build/iteration.json or raise the cap to continue." >&2
  exit 2
fi

exit 0
