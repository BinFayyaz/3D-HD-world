import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Sandbox preview only: allow the proxied host (Vite 5 ignores __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS).
const previewHost = process.env.BASE44_PREVIEW_MODE === '1' && process.env.BASE44_SANDBOX_HOST_DOMAIN
  ? ['.' + process.env.BASE44_SANDBOX_HOST_DOMAIN, '.base44-preview.app'] : undefined;
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0', port: 3000, watch: { usePolling: true }, ...(previewHost && { allowedHosts: previewHost }),
    // same-origin WebSocket relay for multiplayer (/mp -> mp service)
    proxy: { '/mp': { target: process.env.MP_URL || 'http://localhost:3001', ws: true } },
  },
});
