import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteVideoApiPlugin } from './server/viteVideoApiPlugin.mjs';

export default defineConfig({
  plugins: [react(), tailwindcss(), viteVideoApiPlugin()],
});
