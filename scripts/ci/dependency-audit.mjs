import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

// Security gate: fail CI only on vulnerabilities that reach RUNTIME — i.e. what
// actually ships to users. Dev-only tooling vulns (lint, build, test deps) are
// recorded in the uploaded artifacts for review but do not block a release, since
// they never run in production and often have no upstream patch yet.

function audit(args, path) {
  const result = spawnSync(
    process.execPath,
    [process.env.npm_execpath, 'audit', '--json', ...args],
    { encoding: 'utf8' },
  );
  writeFileSync(path, result.stdout || '');
  try {
    // npm audit exits 0 (clean) or 1 (vulns found); either way stdout is the report.
    return [0, 1].includes(result.status) ? JSON.parse(result.stdout) : null;
  } catch {
    return null; // unparseable (e.g. advisory server unreachable)
  }
}

const highOrCritical = v => ['high', 'critical'].includes(v.severity);

// Runtime audit must succeed and must be clean. This is the hard gate.
const runtime = audit(['--omit=dev'], 'runtime-dependency-audit.json');
assert.ok(runtime?.vulnerabilities, 'Runtime dependency audit failed to run');
const runtimeBlocking = Object.values(runtime.vulnerabilities).filter(highOrCritical);
assert.equal(
  runtimeBlocking.length,
  0,
  `Runtime dependencies have high/critical vulnerabilities: ${runtimeBlocking.map(v => v.name).join(', ') || '(none)'}`,
);

// Full audit (incl. dev deps) is informational only — never blocks.
const full = audit([], 'dependency-audit.json');
const nonRuntime = full?.vulnerabilities ? Object.values(full.vulnerabilities).filter(highOrCritical) : [];
if (nonRuntime.length) {
  console.log(`Non-runtime (dev-only) high/critical findings, not blocking: ${nonRuntime.map(v => v.name).join(', ')}`);
} else {
  console.log('Runtime clean. No blocking dependency vulnerabilities.');
}
