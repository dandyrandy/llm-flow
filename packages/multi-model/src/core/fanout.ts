import { getProvider } from '../providers/index.js';
import type { FanOutOptions, FanOutResult } from '../types.js';
import {
  generateSessionId,
  resolveSessionDir,
  writeSessionArtifacts,
} from './session.js';

export async function fanOut(options: FanOutOptions): Promise<FanOutResult> {
  if (options.providers.length === 0) {
    throw new Error('fanOut requires at least one provider');
  }
  const sessionId = options.sessionId ?? generateSessionId();
  const sessionDir = resolveSessionDir(sessionId, options.sessionRoot);
  const startedAt = new Date().toISOString();
  const profile = options.profile ?? 'max-quality';

  const results = await Promise.all(
    options.providers.map((name) =>
      getProvider(name).query(options.prompt, {
        profile,
        timeoutMs: options.timeoutMs,
        cwd: options.cwd,
      })
    )
  );

  const finishedAt = new Date().toISOString();

  await writeSessionArtifacts({
    sessionId,
    sessionDir,
    prompt: options.prompt,
    providers: options.providers,
    profile,
    startedAt,
    finishedAt,
    results,
  });

  return { sessionId, sessionDir, results };
}

export async function doctor(): Promise<
  Array<{ provider: string; available: boolean; cliCommand: string }>
> {
  const { PROVIDERS } = await import('../providers/index.js');
  const entries = Object.values(PROVIDERS);
  return Promise.all(
    entries.map(async (p) => ({
      provider: p.name,
      cliCommand: p.cliCommand,
      available: await p.isAvailable(),
    }))
  );
}
