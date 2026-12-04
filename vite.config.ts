import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/photo_view/',
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
  },
});
