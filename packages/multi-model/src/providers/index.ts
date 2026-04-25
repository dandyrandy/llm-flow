import type { Provider, ProviderName } from '../types.js';
import { ClaudeProvider } from './claude.js';
import { GeminiProvider } from './gemini.js';
import { CodexProvider } from './codex.js';

export const PROVIDERS: Record<ProviderName, Provider> = {
  claude: new ClaudeProvider(),
  gemini: new GeminiProvider(),
  codex: new CodexProvider(),
};

export const PROVIDER_NAMES: ProviderName[] = ['claude', 'gemini', 'codex'];

export function getProvider(name: ProviderName): Provider {
  const provider = PROVIDERS[name];
  if (!provider) throw new Error(`Unknown provider: ${name}`);
  return provider;
}

export { ClaudeProvider, GeminiProvider, CodexProvider };
