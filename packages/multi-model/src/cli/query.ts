import { readFile } from 'node:fs/promises';
import { fanOut } from '../core/fanout.js';
import { PROVIDER_NAMES } from '../providers/index.js';
import type { Profile, ProviderName } from '../types.js';
import { flag, optionalNumber, optionalString, parseArgs, requireString } from './args.js';

export async function runQuery(argv: string[]): Promise<void> {
  const { flags } = parseArgs(argv);

  const providers = parseProviders(requireString(flags, 'providers'));
  const prompt = await loadPrompt(flags);
  const profile = parseProfile(optionalString(flags, 'profile'));
  const sessionId = optionalString(flags, 'session');
  const sessionRoot = optionalString(flags, 'session-root');
  const timeoutMs = optionalNumber(flags, 'timeout-ms');
  const cwd = optionalString(flags, 'cwd');
  const wantJson = flag(flags, 'json');

  const result = await fanOut({
    providers,
    prompt,
    profile,
    sessionId,
    sessionRoot,
    timeoutMs,
    cwd,
  });

  if (wantJson) {
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    return;
  }

  process.stdout.write(`session: ${result.sessionId}\n`);
  process.stdout.write(`dir:     ${result.sessionDir}\n`);
  for (const r of result.results) {
    const status = r.success ? 'ok' : `fail (${r.error ?? 'unknown'})`;
    process.stdout.write(`  ${r.provider.padEnd(8)} ${status} ${r.durationMs}ms\n`);
  }

  const allFailed = result.results.every((r) => !r.success);
  if (allFailed) process.exit(1);
}

async function loadPrompt(flags: Record<string, string | boolean>): Promise<string> {
  const inline = optionalString(flags, 'prompt');
  const file = optionalString(flags, 'prompt-file');
  if (inline && file) throw new Error('provide either --prompt or --prompt-file, not both');
  if (inline) return inline;
  if (file) return readFile(file, 'utf8');
  throw new Error('missing --prompt or --prompt-file');
}

function parseProviders(raw: string): ProviderName[] {
  const tokens = raw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.length === 0) throw new Error('--providers must include at least one entry');
  for (const t of tokens) {
    if (!(PROVIDER_NAMES as readonly string[]).includes(t)) {
      throw new Error(`unknown provider: ${t} (valid: ${PROVIDER_NAMES.join(',')})`);
    }
  }
  return tokens as ProviderName[];
}

function parseProfile(raw?: string): Profile {
  if (raw === undefined) return 'max-quality';
  if (raw !== 'balanced' && raw !== 'max-quality') {
    throw new Error(`--profile must be 'balanced' or 'max-quality', got: ${raw}`);
  }
  return raw;
}
