import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      react: 'preact/compat',
      'react-dom/test-utils': 'preact/test-utils',
      'react-dom/client': 'preact/compat/client',
      'react-dom': 'preact/compat',
      'react/jsx-runtime': 'preact/jsx-runtime',
    },
  },
  build: {
    minify: 'esbuild',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/preact')) return 'vendor-preact';
          if (id.includes('/src/engine/calculator')) return 'engine-calc';
          if (id.includes('/src/engine/')) return 'engine-data';
          if (id.includes('/src/components/Modals')) return 'ui-modals';
          if (id.includes('/src/components/LegalPages') || id.includes('/src/components/FaqSection') || id.includes('/src/components/GlobalFooter') || id.includes('/src/components/PackStationSheet')) {
            return 'ui-legal-print';
          }
          if (id.includes('/src/components/BoxLibraryPanel')) return 'ui-boxes';
          if (id.includes('/src/components/SkuCatalogPanel')) return 'ui-sku';
          if (id.includes('/src/components/PresetsPanel')) return 'ui-presets';
          if (id.includes('/src/components/IsometricVisualizer')) return 'ui-viz';
          if (id.includes('/src/components/CliffRadarPanel') || id.includes('/src/components/BoxFleetSolverPanel')) {
            return 'ui-radar-fleet';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
