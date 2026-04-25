export interface ParsedArgs {
  flags: Record<string, string | boolean>;
  positional: string[];
}

export function parseArgs(argv: string[]): ParsedArgs {
  const flags: Record<string, string | boolean> = {};
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i++;
      }
    } else {
      positional.push(token);
    }
  }
  return { flags, positional };
}

export function requireString(flags: Record<string, string | boolean>, key: string): string {
  const v = flags[key];
  if (typeof v !== 'string' || v.length === 0) {
    throw new Error(`missing required --${key} <value>`);
  }
  return v;
}

export function optionalString(
  flags: Record<string, string | boolean>,
  key: string
): string | undefined {
  const v = flags[key];
  return typeof v === 'string' ? v : undefined;
}

export function optionalNumber(
  flags: Record<string, string | boolean>,
  key: string
): number | undefined {
  const v = flags[key];
  if (typeof v !== 'string') return undefined;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`--${key} must be a number, got: ${v}`);
  return n;
}

export function flag(flags: Record<string, string | boolean>, key: string): boolean {
  return flags[key] === true;
}
