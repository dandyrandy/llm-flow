export type ProviderName = 'claude' | 'gemini' | 'codex';

export type Profile = 'balanced' | 'max-quality';

export interface ProviderInvocation {
  args: string[];
  input?: string;
}

export interface ProviderQueryOptions {
  profile?: Profile;
  timeoutMs?: number;
  cwd?: string;
}

export interface ProviderQueryResult {
  provider: ProviderName;
  success: boolean;
  content: string | null;
  error?: string;
  durationMs: number;
}

export interface Provider {
  readonly name: ProviderName;
  readonly cliCommand: string;
  isAvailable(): Promise<boolean>;
  query(prompt: string, options?: ProviderQueryOptions): Promise<ProviderQueryResult>;
}

export interface FanOutOptions extends ProviderQueryOptions {
  providers: ProviderName[];
  prompt: string;
  sessionId?: string;
  sessionRoot?: string;
}

export interface FanOutResult {
  sessionId: string;
  sessionDir: string;
  results: ProviderQueryResult[];
}

export interface SessionMetadata {
  sessionId: string;
  startedAt: string;
  finishedAt: string;
  providers: ProviderName[];
  profile: Profile;
  results: Array<{
    provider: ProviderName;
    success: boolean;
    durationMs: number;
    error?: string;
  }>;
}
