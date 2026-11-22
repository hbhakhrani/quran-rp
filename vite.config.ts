import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { renderSurahNumberIcon } from './scripts/surahIconGen.mjs';

interface ParsedSurah {
  id: number;
  nameSimple: string;
}

function readSurahList(): ParsedSurah[] {
  const src = fs.readFileSync(path.resolve(__dirname, 'src/data/surahs.ts'), 'utf-8');
  const results: ParsedSurah[] = [];
  const regex = /\{\s*id:\s*(\d+),\s*nameSimple:\s*'((?:\\'|[^'])+)'/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(src)) !== null) {
    results.push({
      id: Number(match[1]),
      nameSimple: match[2].replace(/\\'/g, "'"),
    });
  }
  return results;
}

function offlinePwaAndSurahShortcutsPlugin(): Plugin {
  return {
    name: 'offline-pwa-and-surah-shortcuts',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const templatePath = path.resolve(__dirname, 'src/sw-template.js');
      const indexHtmlPath = path.join(distDir, 'index.html');
      if (!fs.existsSync(distDir) || !fs.existsSync(templatePath) || !fs.existsSync(indexHtmlPath)) {
        return;
      }

      // 1. Collect core app shell files for Service Worker precache (before generating 114 surah pages)
      const collected: string[] = ['/'];
      const walk = (dir: string, prefix = '') => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const rel = `${prefix}/${entry.name}`;
          if (entry.isDirectory()) {
            if (rel === '/surah' || rel === '/icons') continue;
            walk(path.join(dir, entry.name), rel);
          } else if (entry.name !== 'sw.js') {
            collected.push(rel);
          }
        }
      };
      walk(distDir);

      // 2. Generate 114 bookmarkable Surah pages, manifests, and bold numbered PNG icons
      const surahs = readSurahList();
      const baseHtml = fs.readFileSync(indexHtmlPath, 'utf-8');
      const iconsDir = path.join(distDir, 'icons', 'surah');
      fs.mkdirSync(iconsDir, { recursive: true });

      for (const surah of surahs) {
        const icon192Name = `${surah.id}-192.png`;
        const icon512Name = `${surah.id}-512.png`;
        fs.writeFileSync(
          path.join(iconsDir, icon192Name),
          renderSurahNumberIcon(surah.id, 192)
        );
        fs.writeFileSync(
          path.join(iconsDir, icon512Name),
          renderSurahNumberIcon(surah.id, 512)
        );

        const surahDir = path.join(distDir, 'surah', String(surah.id));
        fs.mkdirSync(surahDir, { recursive: true });

        const shortTitle = `${surah.id} ${surah.nameSimple}`;
        const fullTitle = `${surah.id}. ${surah.nameSimple} — Noor Line`;

        const surahManifest = {
          id: `/surah/${surah.id}`,
          name: fullTitle,
          short_name: shortTitle.length > 14 ? `Surah ${surah.id}` : shortTitle,
          description: `Surah ${surah.id} (${surah.nameSimple}) in Noor Line high-contrast single-line Quran reader.`,
          start_url: `/surah/${surah.id}`,
          scope: `/surah/${surah.id}`,
          display: 'standalone',
          background_color: '#000000',
          theme_color: '#000000',
          orientation: 'any',
          icons: [
            {
              src: `/icons/surah/${icon192Name}`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `/icons/surah/${icon512Name}`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `/icons/surah/${icon512Name}`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        };

        fs.writeFileSync(
          path.join(surahDir, 'manifest.json'),
          JSON.stringify(surahManifest, null, 2),
          'utf-8'
        );

        const surahHtml = baseHtml
          .replace(
            /<title>[^<]*<\/title>/,
            `<title>${fullTitle}</title>`
          )
          .replace(
            /<meta name="apple-mobile-web-app-title" content="[^"]*" \/>/,
            `<meta name="apple-mobile-web-app-title" content="${shortTitle}" />`
          )
          .replace(
            /<link rel="icon" type="image\/png" sizes="192x192" href="[^"]*" \/>/,
            `<link rel="icon" type="image/png" sizes="192x192" href="/icons/surah/${icon192Name}" />`
          )
          .replace(
            /<link rel="icon" type="image\/svg\+xml" href="[^"]*" \/>/,
            `<link rel="icon" type="image/png" sizes="512x512" href="/icons/surah/${icon512Name}" />`
          )
          .replace(
            /<link rel="apple-touch-icon" sizes="180x180" href="[^"]*" \/>/,
            `<link rel="apple-touch-icon" sizes="192x192" href="/icons/surah/${icon192Name}" />`
          )
          .replace(
            /<link rel="manifest" href="[^"]*" \/>/,
            `<link rel="manifest" href="/surah/${surah.id}/manifest.json" />`
          );

        fs.writeFileSync(path.join(surahDir, 'index.html'), surahHtml, 'utf-8');
      }

      // 3. Emit versioned Service Worker precaching core app shell
      const cacheVersion = `noor-line-app-${Date.now().toString(36)}`;
      const template = fs.readFileSync(templatePath, 'utf-8');
      const output = template
        .replace('__APP_CACHE__', cacheVersion)
        .replace('__PRECACHE_URLS__', JSON.stringify(collected, null, 2));

      fs.writeFileSync(path.join(distDir, 'sw.js'), output, 'utf-8');
    },
  };
}

export default defineConfig({
  plugins: [react(), offlinePwaAndSurahShortcutsPlugin()],
  server: {
    host: true,
    port: 5173,
    allowedHosts: true,
  },
});
