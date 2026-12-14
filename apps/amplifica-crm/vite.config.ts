import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

// Sem loadEnv/define de segredos: chave de IA (GEMINI_API_KEY) fica só no servidor,
// nunca no bundle do navegador.
export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    // App padrão da agência: http://localhost:5174/agencia/admin/
    base: '/agencia/admin/',
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        '@ederson-agencia/shared': path.resolve(__dirname, '../../packages/shared/src/index.ts'),
      },
    },
    server: {
      hmr: process.env.CRM_HMR_CLIENT_PORT ? false : { path: '/agencia/admin/vite-hmr' },
    },
    optimizeDeps: {
      exclude: ['pg', 'pg-native', 'postgres-bytea'],
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      rollupOptions: {
        external: ['pg', 'pg-native'],
      },
    },
  };
});
