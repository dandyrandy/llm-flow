import { spawn } from 'node:child_process';
import type {
  Profile,
  Provider,
  ProviderInvocation,
  ProviderName,
  ProviderQueryOptions,
  ProviderQueryResult,
} from '../types.js';

const DEFAULT_TIMEOUT_MS = 300_000;

export abstract class BaseProvider implements Provider {
  abstract readonly name: ProviderName;
  abstract readonly cliCommand: string;

  protected abstract buildInvocation(prompt: string, profile: Profile): ProviderInvocation;

  private availabilityCache: boolean | null = null;

  async isAvailable(): Promise<boolean> {
    if (this.availabilityCache !== null) return this.availabilityCache;
    this.availabilityCache = await whichExists(this.cliCommand);
    return this.availabilityCache;
  }

  async query(prompt: string, options?: ProviderQueryOptions): Promise<ProviderQueryResult> {
    const start = Date.now();
    const profile = options?.profile ?? 'max-quality';
    const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const cwd = options?.cwd;

    if (!(await this.isAvailable())) {
      return {
        provider: this.name,
        success: false,
        content: null,
        error: `${this.cliCommand} CLI not on PATH`,
        durationMs: Date.now() - start,
      };
    }

    const invocation = this.buildInvocation(prompt, profile);
    const result = await runCommand(this.cliCommand, invocation, timeoutMs, cwd);
    return {
      provider: this.name,
      success: result.success,
      content: result.content,
      error: result.error,
      durationMs: Date.now() - start,
    };
  }
}

function whichExists(command: string): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn('which', [command], { stdio: 'ignore' });
    child.on('close', (code) => resolve(code === 0));
    child.on('error', () => resolve(false));
  });
}

interface CommandResult {
  success: boolean;
  content: string | null;
  error?: string;
}

function runCommand(
  command: string,
  invocation: ProviderInvocation,
  timeoutMs: number,
  cwd?: string
): Promise<CommandResult> {
  return new Promise((resolve) => {
    const child = spawn(command, invocation.args, { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill('SIGKILL');
      resolve({ success: false, content: null, error: `timeout after ${timeoutMs}ms` });
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ success: false, content: null, error: err.message });
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code !== 0) {
        resolve({
          success: false,
          content: null,
          error: stderr.trim() || `exit code ${code}`,
        });
        return;
      }
      resolve({ success: true, content: stdout });
    });

    if (invocation.input !== undefined) {
      child.stdin.write(invocation.input);
    }
    child.stdin.end();
  });
}
