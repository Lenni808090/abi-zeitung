import { writeFileSync } from 'node:fs';
import { rolldown } from 'rolldown';
import { build } from 'vite';

await build();
const bundle = await rolldown({ input: 'server/worker.js' });
try {
  await bundle.write({ file: 'dist/_worker.js', format: 'esm' });
} finally {
  await bundle.close();
}
writeFileSync('dist/_routes.json', JSON.stringify({ version: 1, include: ['/api/*'], exclude: [] }));
