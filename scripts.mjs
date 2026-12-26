// Po buildzie: serwer w jednym pliku + wersja solo w jednym pliku HTML (bez instalacji czegokolwiek).
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
await build({ entryPoints:['server/index.ts'], bundle:true, platform:'node', format:'esm', target:'node18', outfile:'dist/server.js', external:['bufferutil','utf-8-validate','pg-native','pg-cloudflare'],
  banner:{ js:"import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" }, define:{ 'process.env.PUBLIC_DIR':'"./public"' } });
const js=(await build({ entryPoints:['client/main.ts'], bundle:true, format:'iife', minify:true, target:'es2022', write:false })).outputFiles[0].text;
const css=readFileSync('client/ui/style.css','utf8');
const html=readFileSync('client/index.html','utf8')
  .replace('<link rel="stylesheet" href="./ui/style.css">',()=>`<style>${css}</style>`)
  .replace('<script type="module" src="./main.ts"></script>',()=>`<script>${js.replace(/<\/script/g,'<\\/script')}</script>`);
writeFileSync('dist/carpageddon-solo.html',html);
console.log('OK: dist/server.js, dist/carpageddon-solo.html');
