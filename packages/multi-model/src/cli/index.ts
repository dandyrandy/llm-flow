#!/usr/bin/env node
import { runQuery } from './query.js';
import { runDoctor } from './doctor.js';
import { runMcp } from './mcp.js';

const USAGE = `multi-model — run a prompt across multiple AI provider CLIs

Usage:
  multi-model query   --providers <list> [--prompt-file <f>|--prompt <s>] [options]
  multi-model doctor                                            check provider availability
  multi-model mcp                                               start MCP server (stdio)

Common options for 'query':
  --providers <list>         comma-separated subset of: claude,gemini,codex
  --prompt <text>            prompt string (alternative to --prompt-file)
  --prompt-file <path>       file containing the prompt
  --session <id>             reuse a session id (default: timestamp_rand)
  --session-root <dir>       base directory for sessions (default: .llm-flow/sessions)
  --profile <p>              balanced | max-quality (default: max-quality)
  --timeout-ms <n>           per-provider timeout (default: 300000)
  --cwd <dir>                working directory passed to provider CLIs
  --json                     emit final FanOutResult JSON to stdout
`;

async function main(): Promise<void> {
  const [, , command, ...rest] = process.argv;
  if (!command || command === '-h' || command === '--help') {
    process.stdout.write(USAGE);
    process.exit(0);
  }

  switch (command) {
    case 'query':
      await runQuery(rest);
      return;
    case 'doctor':
      await runDoctor(rest);
      return;
    case 'mcp':
      await runMcp();
      return;
    default:
      process.stderr.write(`Unknown command: ${command}\n\n${USAGE}`);
      process.exit(2);
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  process.stderr.write(`multi-model: ${message}\n`);
  process.exit(1);
});
