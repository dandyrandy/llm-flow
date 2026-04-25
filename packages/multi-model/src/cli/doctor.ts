import { doctor } from '../core/fanout.js';
import { flag, parseArgs } from './args.js';

export async function runDoctor(argv: string[]): Promise<void> {
  const { flags } = parseArgs(argv);
  const wantJson = flag(flags, 'json');
  const report = await doctor();

  if (wantJson) {
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
    return;
  }

  for (const entry of report) {
    const mark = entry.available ? 'ok ' : 'MISSING';
    process.stdout.write(`${mark}  ${entry.provider.padEnd(8)} (${entry.cliCommand})\n`);
  }
  const anyMissing = report.some((r) => !r.available);
  if (anyMissing) process.exit(1);
}
