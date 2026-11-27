import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(process.cwd());
const distDir = path.join(rootDir, 'dist');
const assetsDir = path.join(distDir, 'assets');

const cssFile = fs.readdirSync(assetsDir).find((f) => f.endsWith('.css'));
const jsFile = fs.readdirSync(assetsDir).find((f) => f.endsWith('.js'));

if (!cssFile || !jsFile) {
  throw new Error('Không tìm thấy file CSS/JS đã build trong dist/assets. Hãy chạy npm run build trước.');
}

const css = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8');
const js = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8').replace(/<\/script>/gi, '<\\/script>');

const pulsePng = fs.readFileSync(path.join(distDir, 'icons', 'icon-pulse-180.png'));
const clipPng = fs.readFileSync(path.join(distDir, 'icons', 'icon-clipboard-180.png'));
const pulseDataUri = `data:image/png;base64,${pulsePng.toString('base64')}`;
const clipDataUri = `data:image/png;base64,${clipPng.toString('base64')}`;

const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="WardRounds" />
  <meta id="theme-color-meta" name="theme-color" content="#ffffff" />
  <meta name="format-detection" content="telephone=no" />
  <link id="apple-touch-icon-link" rel="apple-touch-icon" sizes="180x180" href="${pulseDataUri}" />
  <link rel="icon" type="image/png" href="${pulseDataUri}" />
  <title>WardRounds — Điểm bệnh tại giường</title>
  <style>${css}</style>
</head>
<body class="bg-slate-50 text-slate-800 antialiased min-h-dvh flex flex-col transition-colors duration-200 overflow-x-clip">
  <div id="app" class="flex-1 w-full max-w-5xl mx-auto flex flex-col min-h-dvh"></div>
  <div id="toast-container" class="fixed bottom-24 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 w-[92%] max-w-sm pointer-events-none"></div>
  <div id="modal-root" class="fixed inset-0 z-40 hidden items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4 overflow-hidden"></div>
  <script>
    window.__WARDROUNDS_DISABLE_SW__ = true;
    window.__WARDROUNDS_CUSTOM_ICONS__ = {
      pulse: ${JSON.stringify(pulseDataUri)},
      clipboard: ${JSON.stringify(clipDataUri)}
    };
  </script>
  <script type="module">${js}</script>
</body>
</html>`;

const standaloneOut = path.join(distDir, 'wardrounds-standalone.html');
fs.writeFileSync(standaloneOut, html, 'utf8');
console.log(`Built standalone HTML: ${standaloneOut} (${(html.length / 1024).toFixed(1)} KB)`);

const artifactOut = process.argv[2];
if (artifactOut) {
  fs.writeFileSync(artifactOut, html, 'utf8');
  console.log(`Synced artifact HTML: ${artifactOut} (${(html.length / 1024).toFixed(1)} KB)`);
}
