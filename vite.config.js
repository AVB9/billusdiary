import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

const ROOT_DIR = import.meta.dirname;

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // master root alias
      '@': path.resolve(ROOT_DIR, './src'),

      // folder-specific aliases
      '@components': path.resolve(ROOT_DIR, './src/components'),
      '@ui': path.resolve(ROOT_DIR, './src/components/ui'),
      '@modals': path.resolve(ROOT_DIR, './src/components/modals'),
      '@layout': path.resolve(ROOT_DIR, './src/components/layout'),
      '@widgets': path.resolve(ROOT_DIR, './src/widgets'),
      '@tabs': path.resolve(ROOT_DIR, './src/tabs'),
      '@services': path.resolve(ROOT_DIR, './src/services'),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-mui',
              test: /node_modules[\\/](@mui|@emotion)/,
              priority: 20,
            },
            {
              name: 'vendor-firebase',
              test: /node_modules[\\/](firebase|@firebase)/,
              priority: 20,
            },
            {
              name: 'vendor-react',
              test: /node_modules[\\/](react|react-dom|react-router|scheduler)/,
              priority: 15,
            },
          ],
        },
      },
    },
  },
});
