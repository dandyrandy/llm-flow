import type { Profile, ProviderInvocation, ProviderName } from '../types.js';
import { BaseProvider } from './base.js';

export class GeminiProvider extends BaseProvider {
  readonly name: ProviderName = 'gemini';
  readonly cliCommand = 'gemini';

  protected buildInvocation(prompt: string, profile: Profile): ProviderInvocation {
    const args: string[] = [];
    if (profile === 'max-quality') args.push('-m', 'gemini-3.1-pro-preview');
    return { args, input: prompt };
  }
}
