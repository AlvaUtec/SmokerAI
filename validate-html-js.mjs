import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const HTML_FILES = ['index.html', 'ar.html'];
const tmp = await mkdtemp(path.join(tmpdir(), 'smokert-js-'));

try {
  for (const file of HTML_FILES) {
    const html = await readFile(file, 'utf8');
    const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
    for (let i = 0; i < scripts.length; i++) {
      const scriptPath = path.join(tmp, `${path.basename(file)}.${i}.js`);
      await writeFile(scriptPath, scripts[i][1]);
      const result = spawnSync(process.execPath, ['--check', scriptPath], { encoding: 'utf8' });
      if (result.status !== 0) {
        process.stderr.write(result.stderr || result.stdout);
        throw new Error(`Fallo node --check en ${file}, script inline ${i}`);
      }
      console.log(`OK ${file} script inline ${i}`);
    }
  }
} finally {
  await rm(tmp, { recursive: true, force: true });
}
