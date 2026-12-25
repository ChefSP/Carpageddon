import { defineConfig } from 'vite';
export default defineConfig({ root:'client', base:'./', build:{ outDir:'../dist/public', emptyOutDir:true, chunkSizeWarningLimit:1200 }, server:{ port:5173 } });
