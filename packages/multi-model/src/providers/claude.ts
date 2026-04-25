import type { Profile, ProviderInvocation, ProviderName } from '../types.js';
import { BaseProvider } from './base.js';

export class ClaudeProvider extends BaseProvider {
  readonly name: ProviderName = 'claude';
  readonly cliCommand = 'claude';

  protected buildInvocation(prompt: string, profile: Profile): ProviderInvocation {
    const args = ['--print', '--output-format', 'text'];
    if (profile === 'max-quality') args.push('--model', 'opus');
    return { args, input: prompt };
  }
}
