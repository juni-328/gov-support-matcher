import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // 로컬 개발: /api 요청을 wrangler dev(8787)로 전달
    proxy: { '/api': 'http://localhost:8787' },
  },
});
