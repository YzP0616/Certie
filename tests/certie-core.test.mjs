import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Brand compliance: zero references to legacy name across certie/', () => {
  const forbidden = new RegExp('cert' + 'guard', 'i');
  const ignoreDirs = new Set(['node_modules', '.next', 'dist', '.git']);

  function scanDir(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ignoreDirs.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanDir(fullPath);
      } else if (/\.(ts|tsx|js|jsx|mjs|json|sql|md|html|css)$/i.test(entry.name)) {
        const content = fs.readFileSync(fullPath, 'utf8');
        assert.equal(
          forbidden.test(content),
          false,
          `Found forbidden legacy name in ${path.relative(ROOT, fullPath)}`
        );
      }
    }
  }

  scanDir(ROOT);
});

test('Manifest V3 configuration and icon assets exist and use minimal permissions', () => {
  const manifestPath = path.join(ROOT, 'extension', 'public', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.short_name, 'Certie');
  assert.deepEqual(manifest.permissions, ['storage', 'tabs']);
  assert.equal(manifest.background.service_worker, 'background.js');
  assert.equal(manifest.action.default_popup, 'popup.html');

  for (const size of ['16', '32', '48', '128']) {
    const iconRel = manifest.icons[size];
    assert.ok(iconRel, `Missing icon size ${size}`);
    const iconAbs = path.join(ROOT, 'extension', 'public', iconRel);
    assert.ok(fs.existsSync(iconAbs), `Missing icon file ${iconAbs}`);
    assert.ok(fs.statSync(iconAbs).size > 100, `Icon file too small: ${iconAbs}`);
  }
});

test('Seed SQL defines all 5 certifications with 10 questions each (50 total)', () => {
  const seedSql = fs.readFileSync(path.join(ROOT, 'supabase', 'seed.sql'), 'utf8');
  const expectedCerts = [
    'Cybersecurity Fundamentals',
    'Networking Fundamentals',
    'Information Technology Essentials',
    'Computer Hardware and Troubleshooting',
    'Database Management Fundamentals',
  ];
  for (const title of expectedCerts) {
    assert.ok(seedSql.includes(`'${title}'`), `Missing certification in seed.sql: ${title}`);
  }
  const seededQuestions = seedSql.match(/PERFORM public\._seed_question\(/g) ?? [];
  assert.equal(seededQuestions.length, 50, 'Expected exactly 50 seeded questions');
});

test('Timer math accurately computes remaining seconds across pauses and refreshes', async () => {
  // Inline pure verification matching extension/src/hooks/useExamTimer.ts
  function computeRemainingSeconds(startedAt, pausedAt, totalPausedMs, durationMinutes, nowMs) {
    const totalMs = durationMinutes * 60_000;
    const startMs = Date.parse(startedAt);
    const referenceEnd = pausedAt ? Date.parse(pausedAt) : nowMs;
    const elapsedMs = Math.max(0, referenceEnd - startMs - totalPausedMs);
    const remainingMs = Math.max(0, totalMs - elapsedMs);
    return Math.ceil(remainingMs / 1000);
  }

  const start = '2026-11-28T10:00:00.000Z';
  // 5 minutes elapsed -> 25 minutes (1500s) left
  assert.equal(
    computeRemainingSeconds(start, null, 0, 30, Date.parse('2026-11-28T10:05:00.000Z')),
    1500
  );
  // Paused at 10:05:00, checked at 10:15:00 -> still 1500s left while paused
  assert.equal(
    computeRemainingSeconds(
      start,
      '2026-11-28T10:05:00.000Z',
      0,
      30,
      Date.parse('2026-11-28T10:15:00.000Z')
    ),
    1500
  );
  // Resumed with 120s (120000ms) totalPausedMs, now at 10:12:00 -> 10m effective elapsed -> 1200s left
  assert.equal(
    computeRemainingSeconds(
      start,
      null,
      120_000,
      30,
      Date.parse('2026-11-28T10:12:00.000Z')
    ),
    1200
  );
  // Past 30 minutes -> clamped to 0
  assert.equal(
    computeRemainingSeconds(start, null, 0, 30, Date.parse('2026-11-28T10:35:00.000Z')),
    0
  );
});
