import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {
  DEFAULT_PUBLIC_ORIGIN,
  PUBLIC_SEO_ROUTES,
  SUPPORTED_SEO_LANGS,
  buildPathForRouteAndLang,
  generateRobotsTxt,
  generateSitemapXml,
  injectSeoIntoHtml,
} from './src/utils/seoConfig';

export default defineConfig(() => {
  return {
    envPrefix: ['VITE_'],
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ and generates static SEO pre-rendered HTML routes,
      // 404.html, sitemap.xml, and robots.txt for search crawlers.
      {
        name: 'robotix-seo-and-assets-prerender',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }

          const indexHtmlPath = path.join(distDir, 'index.html');
          if (!fs.existsSync(indexHtmlPath)) {
            return;
          }

          const origin =
            process.env.VITE_SITE_ORIGIN || process.env.SITE_URL || DEFAULT_PUBLIC_ORIGIN;
          const baseHtml = fs.readFileSync(indexHtmlPath, 'utf8');

          // Emit sitemap.xml & robots.txt
          fs.writeFileSync(path.join(distDir, 'sitemap.xml'), generateSitemapXml(origin), 'utf8');
          fs.writeFileSync(path.join(distDir, 'robots.txt'), generateRobotsTxt(origin), 'utf8');

          // Pre-render all localized public routes with exact <title>, canonical, hreflang, OG, and JSON-LD
          for (const route of PUBLIC_SEO_ROUTES) {
            for (const lang of SUPPORTED_SEO_LANGS) {
              const routePath = buildPathForRouteAndLang(route.id, lang);
              const renderedHtml = injectSeoIntoHtml(baseHtml, routePath, origin);
              if (routePath === '/') {
                fs.writeFileSync(indexHtmlPath, renderedHtml, 'utf8');
              } else {
                const subDir = path.join(distDir, routePath.replace(/^\/+/, ''));
                fs.mkdirSync(subDir, {recursive: true});
                fs.writeFileSync(path.join(subDir, 'index.html'), renderedHtml, 'utf8');
              }
            }
          }

          // Pre-render 404.html & private entry shells with index, follow meta tags
          fs.writeFileSync(
            path.join(distDir, '404.html'),
            injectSeoIntoHtml(baseHtml, '/page-introuvable-404', origin),
            'utf8',
          );
          for (const priv of [
            'espace-eleve',
            'espace-parent',
            'espace-prof',
            'robotix/primaire/jeux',
            'robotix/primaire/jeux/decouvrir-ordinateur',
            'robotix/primaire/jeux/quiz-informatique',
            'robotix/primaire/jeux/defis-scratch',
            'robotix/primaire/jeux/defis-robotique',
            'robotix/primaire/jeux/dactylographie',
            'robotix/primaire/jeux/logique-algorithmes',
          ]) {
            const privDir = path.join(distDir, priv);
            fs.mkdirSync(privDir, {recursive: true});
            fs.writeFileSync(
              path.join(privDir, 'index.html'),
              injectSeoIntoHtml(baseHtml, `/${priv}`, origin),
              'utf8',
            );
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/firebase/')) {
              return 'vendor-firebase';
            }
            if (id.includes('node_modules/jspdf')) {
              return 'vendor-pdf';
            }
            if (id.includes('node_modules/lucide-react')) {
              return 'vendor-icons';
            }
          },
        },
      },
    },
    optimizeDeps: {
      include: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
