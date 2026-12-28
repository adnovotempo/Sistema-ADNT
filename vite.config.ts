import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// BASE_PATH permite publicar em subpasta (GitHub Pages: /Sistema-ADNT/).
// No Netlify fica vazio e o sistema roda na raiz.
const base = process.env.BASE_PATH || '/';

// Identificador desta montagem do sistema. Vai para o código (__APP_BUILD__) e
// para o nome do cache do aplicativo instalado, que assim muda sozinho a cada
// publicação: os aparelhos buscam os arquivos novos sem ninguém trocar número.
const buildId = Date.now().toString(36);

function stampServiceWorker(): Plugin {
  let file = '';
  return {
    name: 'adnt-stamp-sw',
    apply: 'build',
    configResolved(config) {
      file = resolve(config.root, config.build.outDir, 'sw.js');
    },
    writeBundle() {
      const source = readFileSync(file, 'utf8');
      const stamped = source.replace(/const CACHE_NAME = '[^']*';/, `const CACHE_NAME = 'adnt-app-${buildId}';`);
      // Se a linha mudar de formato, o build falha em vez de publicar sem versão.
      if (stamped === source) throw new Error('public/sw.js: linha do CACHE_NAME não encontrada.');
      writeFileSync(file, stamped);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  base,
  plugins: [react(), stampServiceWorker()],
  define: {
    __APP_BUILD__: JSON.stringify(buildId),
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
