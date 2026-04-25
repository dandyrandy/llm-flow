import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { ProviderQueryResult, SessionMetadata, Profile, ProviderName } from '../types.js';

export const DEFAULT_SESSION_ROOT = '.llm-flow/sessions';

export function generateSessionId(): string {
  const ts = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').slice(0, 19);
  const rand = randomBytes(3).toString('hex');
  return `${ts}_${rand}`;
}

export function resolveSessionDir(sessionId: string, sessionRoot?: string): string {
  const root = sessionRoot ?? DEFAULT_SESSION_ROOT;
  return path.isAbsolute(root) ? path.join(root, sessionId) : path.resolve(root, sessionId);
}

export interface SessionWriteInput {
  sessionId: string;
  sessionDir: string;
  prompt: string;
  providers: ProviderName[];
  profile: Profile;
  startedAt: string;
  finishedAt: string;
  results: ProviderQueryResult[];
}

export async function writeSessionArtifacts(input: SessionWriteInput): Promise<void> {
  await mkdir(input.sessionDir, { recursive: true });

  await writeFile(path.join(input.sessionDir, 'prompt.txt'), input.prompt, 'utf8');

  for (const result of input.results) {
    const base = path.join(input.sessionDir, result.provider);
    await writeFile(`${base}.json`, JSON.stringify(result, null, 2), 'utf8');
    if (result.success && result.content !== null) {
      await writeFile(`${base}.md`, result.content, 'utf8');
    }
  }

  const metadata: SessionMetadata = {
    sessionId: input.sessionId,
    startedAt: input.startedAt,
    finishedAt: input.finishedAt,
    providers: input.providers,
    profile: input.profile,
    results: input.results.map((r) => ({
      provider: r.provider,
      success: r.success,
      durationMs: r.durationMs,
      error: r.error,
    })),
  };
  await writeFile(
    path.join(input.sessionDir, 'metadata.json'),
    JSON.stringify(metadata, null, 2),
    'utf8'
  );
}
