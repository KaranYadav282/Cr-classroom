import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' makes the same build work on GitHub Pages sub-paths AND inside the Android app.
export default defineConfig({ base: './', plugins: [react()] });
