# Providers — adding and changing them

A provider is a thin adapter between `fanOut()` and one CLI tool. The adapter only needs to know how to build the right command-line invocation; the base class handles the rest.

## Existing providers

| Name | CLI command | Max-quality model flag |
|---|---|---|
| `claude` | `claude --print --output-format text` | `--model opus` |
| `gemini` | `gemini` | `-m gemini-3.1-pro-preview` |
| `codex`  | `codex exec` | `-m gpt-5.4-codex` |

All three accept the prompt via stdin.

## Adding a new provider

1. **Pick a name and update `ProviderName` in `src/types.ts`:**

   ```ts
   export type ProviderName = 'claude' | 'gemini' | 'codex' | 'mistral';
   ```

2. **Create `src/providers/<name>.ts`:**

   ```ts
   import type { Profile, ProviderInvocation, ProviderName } from '../types.js';
   import { BaseProvider } from './base.js';

   export class MistralProvider extends BaseProvider {
     readonly name: ProviderName = 'mistral';
     readonly cliCommand = 'mistral';

     protected buildInvocation(prompt: string, profile: Profile): ProviderInvocation {
       const args: string[] = [];
       if (profile === 'max-quality') args.push('-m', 'mistral-large-latest');
       return { args, input: prompt };
     }
   }
   ```

3. **Register it in `src/providers/index.ts`:**

   ```ts
   import { MistralProvider } from './mistral.js';

   export const PROVIDERS: Record<ProviderName, Provider> = {
     claude: new ClaudeProvider(),
     gemini: new GeminiProvider(),
     codex: new CodexProvider(),
     mistral: new MistralProvider(),
   };

   export const PROVIDER_NAMES: ProviderName[] = ['claude', 'gemini', 'codex', 'mistral'];
   ```

4. **Verify:**

   ```bash
   npm run build --workspace @llm-flow/multi-model
   node packages/multi-model/dist/cli/index.js doctor
   ```

   The new provider should appear in the doctor report (with `available: false` if its CLI isn't on PATH).

## What `BaseProvider` handles for you

- `isAvailable()` — checks `which <cliCommand>`, caches the result for the process lifetime.
- `query()` — builds the invocation, spawns the process, pipes the prompt to stdin, waits for stdout/stderr, applies the timeout, normalizes errors, returns a `ProviderQueryResult`.
- Per-provider timeout enforcement (`SIGKILL` after `timeoutMs`).
- Empty-stdin guarantee — even if `invocation.input` is undefined, stdin is closed.

## What you must NOT do

- **Don't reimplement spawn logic in your provider.** If you need different spawn semantics (e.g. a long-running subprocess), update `BaseProvider` so every provider benefits. Don't fork.
- **Don't add availability checks elsewhere.** `isAvailable()` is the one place that runs `which`.
- **Don't add side effects in the constructor.** Providers are instantiated at module load; constructor work runs even when the provider is never used.

## Removing a provider

1. Delete `src/providers/<name>.ts`.
2. Remove from `PROVIDERS` and `PROVIDER_NAMES` in `src/providers/index.ts`.
3. Remove from the `ProviderName` union in `src/types.ts`.
4. Search the rest of the workspace for hard-coded references — particularly the plugin's SKILL.md examples, which list provider names.

## Profile semantics

`profile: 'balanced' | 'max-quality'` is a hint to the provider about how to invoke its CLI. `max-quality` typically pins the strongest available model. `balanced` accepts the CLI's default. Providers are free to interpret this as makes sense for their CLI; there's no contract beyond "max-quality should be at least as good as balanced."

## Testing a new provider locally

After `npm run build`:

```bash
echo "Say hello in one sentence." | node packages/multi-model/dist/cli/index.js query \
  --providers <name> \
  --prompt-file /dev/stdin \
  --session-root /tmp/llm-flow-test
ls /tmp/llm-flow-test/*/
```

You should see `<name>.md`, `<name>.json`, `metadata.json`, and `prompt.txt`.
