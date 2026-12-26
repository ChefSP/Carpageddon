// Po buildzie klienta: serwer w jednym pliku.
import { build } from 'esbuild';
await build({ entryPoints:['server/index.ts'], bundle:true, platform:'node', format:'esm', target:'node18', outfile:'dist/server.js', external:['bufferutil','utf-8-validate','pg-native','pg-cloudflare'],
  banner:{ js:"import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" }, define:{ 'process.env.PUBLIC_DIR':'"./public"' } });
console.log('OK: dist/server.js, dist/public');
