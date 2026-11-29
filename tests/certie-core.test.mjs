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

test('Manifest V3 configuration and icon assets exist with minimal permissions', () => {
  const manifestPath = path.join(ROOT, 'extension', 'public', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.short_name, 'Certie');
  assert.deepEqual(manifest.permissions, ['storage', 'tabs', 'alarms']);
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

test('Schema and seed SQL support external platforms, policies, and completion evidence', () => {
  const schemaSql = fs.readFileSync(path.join(ROOT, 'supabase', 'schema.sql'), 'utf8');
  for (const table of [
    'public.profiles',
    'public.certifications',
    'public.enrollments',
    'public.monitoring_sessions',
    'public.monitoring_events',
    'public.completion_evidence',
  ]) {
    assert.ok(schemaSql.includes(table), `Missing table ${table} in schema.sql`);
  }

  const seedSql = fs.readFileSync(path.join(ROOT, 'supabase', 'seed.sql'), 'utf8');
  for (const platform of ['CISCO_NETACAD', 'IBM_SKILLSBUILD', 'WORKATO_ACADEMY']) {
    assert.ok(seedSql.includes(platform), `Missing external platform ${platform} in seed.sql`);
  }
});

test('Domain allowlist matching handles subdomains cleanly without false positives', () => {
  function isUrlAllowed(targetUrl, allowedDomains) {
    try {
      const parsed = new URL(targetUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
      const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
      return allowedDomains.some((d) => {
        const clean = d.trim().toLowerCase().replace(/^www\./, '');
        return host === clean || host.endsWith(`.${clean}`);
      });
    } catch {
      return false;
    }
  }

  const ciscoDomains = ['netacad.com', 'skillsforall.com', 'credly.com'];
  assert.equal(isUrlAllowed('https://www.netacad.com/courses/cyber', ciscoDomains), true);
  assert.equal(isUrlAllowed('https://learn.skillsforall.com/login', ciscoDomains), true);
  assert.equal(isUrlAllowed('https://www.credly.com/badges/123', ciscoDomains), true);
  assert.equal(isUrlAllowed('https://notnetacad.com/phish', ciscoDomains), false);
  assert.equal(isUrlAllowed('https://google.com/search?q=answers', ciscoDomains), false);
});
