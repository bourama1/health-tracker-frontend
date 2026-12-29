import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Same names as before, so the settings on Vercel keep working
  envPrefix: 'REACT_APP_',
  build: { outDir: 'build' },
  server: { port: 3000, proxy: { '/api': 'http://localhost:5000' } },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.jsx',
  },
});
