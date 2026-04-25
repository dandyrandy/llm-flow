import type { Profile, ProviderInvocation, ProviderName } from '../types.js';
import { BaseProvider } from './base.js';

const MAX_QUALITY_MODEL = 'gpt-5.4-codex';

export class CodexProvider extends BaseProvider {
  readonly name: ProviderName = 'codex';
  readonly cliCommand = 'codex';

  protected buildInvocation(prompt: string, profile: Profile): ProviderInvocation {
    const args: string[] = [];
    if (profile === 'max-quality') args.push('-m', MAX_QUALITY_MODEL);
    args.push('exec');
    return { args, input: prompt };
  }
}
