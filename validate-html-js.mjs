import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const HTML_FILES = ['index.html', 'ar.html'];
const tmp = await mkdtemp(path.join(tmpdir(), 'smokert-js-'));

function check(scriptPath, label) {
  const result = spawnSync(process.execPath, ['--check', scriptPath], { encoding: 'utf8' });
  if (result.status !== 0) {
    process.stderr.write(result.stderr || result.stdout);
    throw new Error(`Fallo node --check en ${label}`);
  }
  console.log(`OK ${label}`);
}

try {
  for (const file of HTML_FILES) {
    const html = await readFile(file, 'utf8');
    const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
    for (let i = 0; i < scripts.length; i++) {
      const scriptPath = path.join(tmp, `${path.basename(file)}.${i}.js`);
      await writeFile(scriptPath, scripts[i][1]);
      check(scriptPath, `${file} script inline ${i}`);
    }
  }
  for (const entry of (await readdir('js')).filter(f => f.endsWith('.js')).sort()) {
    check(path.join('js', entry), `js/${entry}`);
  }
} finally {
  await rm(tmp, { recursive: true, force: true });
}
