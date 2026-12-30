import { defineConfig } from 'vite';

export default defineConfig({
  base: '/gift-2027/',
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
});