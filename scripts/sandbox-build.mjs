// OFFLINE VERIFICATION BUILD, not the production build.
// The real build is `npm run build` (Vite + @tailwindcss/vite). This script exists because the delivery sandbox
// had no npm registry access, so Vite could not be installed. It uses esbuild and the Tailwind v4 compiler API
// directly to produce an equivalent bundle so the UI can be exercised in a real browser.
// Usage: NODE_PATH=/opt/npm-tools/node_modules node scripts/sandbox-build.mjs
import { build } from '/opt/npm-tools/node_modules/esbuild/lib/main.js';
import { compile } from '/opt/npm-tools/node_modules/tailwindcss/dist/lib.mjs';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const out = path.join(root, 'dist-sandbox');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'assets'), { recursive: true });

await build({
  entryPoints: [path.join(root, 'src/main.tsx')],
  bundle: true, format: 'esm', outfile: path.join(out, 'assets/app.js'), jsx: 'automatic', target: 'es2022', minify: true,
  loader: { '.css': 'empty', '.json': 'json' },
  define: { 'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(process.env.VITE_SUPABASE_URL ?? ''), 'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(process.env.VITE_SUPABASE_ANON_KEY ?? ''), 'process.env.NODE_ENV': '"production"' },
  nodePaths: ['/opt/npm-tools/node_modules'], external: ['@supabase/supabase-js'], logLevel: 'warning',
});

// Tailwind: collect candidate class names from the sources, then compile index.css
const files = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : /\.(tsx?|html)$/.test(f) && files.push(p); } })(path.join(root, 'src'));
files.push(path.join(root, 'index.html'));
const candidates = new Set();
for (const f of files) for (const m of fs.readFileSync(f, 'utf8').matchAll(/[^\s"'`<>={}()]+/g)) candidates.add(m[0]);
const twDir = '/opt/npm-tools/node_modules/tailwindcss';
const css = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
const compiler = await compile(css, {
  base: path.join(root, 'src'),
  loadStylesheet: async (id, base) => {
    const p = id === 'tailwindcss' ? path.join(twDir, 'index.css') : id.startsWith('tailwindcss/') ? path.join(twDir, id.slice('tailwindcss/'.length) + (id.endsWith('.css') ? '' : '.css')) : path.resolve(base, id);
    return { path: p, base: path.dirname(p), content: fs.readFileSync(p, 'utf8') };
  },
});
fs.writeFileSync(path.join(out, 'assets/app.css'), compiler.build([...candidates]));
fs.writeFileSync(path.join(out, 'index.html'), fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  .replace('<script type="module" src="/src/main.tsx"></script>', '<link rel="stylesheet" href="./assets/app.css" /><script type="module" src="./assets/app.js"></script>'));
console.log('sandbox build ok:', out, fs.statSync(path.join(out, 'assets/app.js')).size, 'bytes js,', fs.statSync(path.join(out, 'assets/app.css')).size, 'bytes css');
