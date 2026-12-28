import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Not the app's own config: Storybook must not install the offline service
// worker, and screens talk to canned answers, never to a real database.
const fake = path.resolve(import.meta.dirname, 'fake-supabase.js');
export default defineConfig({
  plugins: [
    { name: 'fake-supabase', enforce: 'pre', resolveId: (id) => (/(^|\/)lib\/supabase$|^\.\/supabase$/.test(id) ? fake : null) },
    react(),
  ],
});
