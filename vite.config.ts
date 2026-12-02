/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// Backend Laravel (API REST). En développement, Vite lui transmet /api et /sanctum :
// le navigateur ne voit qu'une seule origine (localhost:5173), donc pas de CORS
// et le cookie de session Sanctum fonctionne normalement.
//
// Cible réglable par VITE_BACKEND_URL (variable d'environnement ou fichier frontend/.env.local,
// ignoré par Git), par exemple http://GED-DC-KNOWING.test (Apache de Laragon, plusieurs requêtes
// traitées en parallèle, plus rapide que « php artisan serve »). Par défaut : php artisan serve.
export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), 'VITE_');
    const BACKEND_URL = process.env.VITE_BACKEND_URL ?? env.VITE_BACKEND_URL ?? 'http://localhost:8004';
    // Hôte virtuel Apache : il faut lui transmettre son propre nom d'hôte (changeOrigin).
    const changeOrigin = !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BACKEND_URL);

    return {
        plugins: [react(), tailwindcss()],
        resolve: {
            alias: {
                '@': fileURLToPath(new URL('./src', import.meta.url)),
            },
        },
        server: {
            port: 5173,
            strictPort: true,
            proxy: {
                '/api': { target: BACKEND_URL, changeOrigin },
                '/sanctum': { target: BACKEND_URL, changeOrigin },
            },
        },
        build: {
            outDir: 'dist',
            emptyOutDir: true,
        },
        test: {
            environment: 'jsdom',
            // Threads plutôt que processus séparés : sur ce poste, le démarrage d'un processus
            // de test dépasse le délai de Vitest (échec « Timeout waiting for worker to respond »).
            pool: 'threads',
            include: ['src/**/*.test.{ts,tsx}'],
            setupFiles: ['src/test/setup.ts'],
        },
    };
});
