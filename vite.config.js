import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    lib: {
      entry: 'src/index.js',
      name: 'CoordinateSelector',
      fileName: 'coordinate-selector',
      formats: ['es'],
      cssFileName: 'style',
    },
    rollupOptions: {
      external: ['leaflet'],
    },
  },
});