// @ts-check
import { defineConfig } from 'astro/config';

// GearLab: static Astro build on Cloudflare Pages (output: dist).
// Pages Functions in /functions (Pinion API) are deployed alongside.
// The same dist/ is wrapped by Capacitor for the Android app.
export default defineConfig({
  site: 'https://gearlab.sujikumar.com',
  output: 'static',
  outDir: './dist',
  // Keep the existing URLs: /shaft-design.html, /stress.html, ...
  build: { format: 'file', inlineStylesheets: 'auto' },
  trailingSlash: 'ignore',
});
