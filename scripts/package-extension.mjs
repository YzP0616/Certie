import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const extDist = path.resolve('extension/dist');
const releaseDir = path.resolve('release');
const zipPath = path.join(releaseDir, 'certie-extension.zip');

if (!fs.existsSync(path.join(extDist, 'manifest.json'))) {
  console.error('Error: extension/dist/manifest.json not found. Run "npm run build:extension" first.');
  process.exit(1);
}

fs.mkdirSync(releaseDir, { recursive: true });
if (fs.existsSync(zipPath)) {
  fs.unlinkSync(zipPath);
}

if (process.platform === 'win32') {
  // Compress-Archive packages the built contents of extension/dist cleanly
  execFileSync(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      `Compress-Archive -Path '${extDist}\\*' -DestinationPath '${zipPath}' -Force`,
    ],
    { stdio: 'inherit' }
  );
} else {
  execFileSync('zip', ['-r', zipPath, '.'], { cwd: extDist, stdio: 'inherit' });
}

const stats = fs.statSync(zipPath);
console.log(`Created distribution ZIP: ${zipPath} (${(stats.size / 1024).toFixed(1)} KB)`);
