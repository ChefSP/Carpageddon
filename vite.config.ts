import { defineConfig } from 'vite';
export default defineConfig({ root:'client', base:'./', build:{ outDir:'../dist/public', emptyOutDir:true, chunkSizeWarningLimit:1200 },
  server:{ port:5173, proxy:{ '/api':'http://localhost:3000', '/ws':{ target:'ws://localhost:3000', ws:true } } } });
