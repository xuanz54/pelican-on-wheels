import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const partsDir = join(root, 'parts');
const files = readdirSync(partsDir).filter(f => !f.startsWith('.')).sort();
const out = ['<!-- Build: Pelican on Wheels · single-file procedural WebGL film -->'];
for (const f of files) {
  const txt = readFileSync(join(partsDir, f), 'utf8').replace(/\r\n/g, '\n').replace(/\s+$/, '');
  out.push(txt);
}
const html = out.join('\n') + '\n';
writeFileSync(join(root, 'Pelican-on-Wheels-3D.html'), html, 'utf8');
// identical copy so GitHub Pages serves the game directly at the site root
writeFileSync(join(root, 'index.html'), html, 'utf8');
console.log('Built Pelican-on-Wheels-3D.html + index.html', (html.length / 1024).toFixed(1) + ' KB', 'from', files.length, 'parts');
