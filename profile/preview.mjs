import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const PORT = Number(process.env.PREVIEW_PORT || 4199);

function buildHtml() {
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const replacePic = (isDark) => (block) => {
    const srcM = block.match(/src="([^"]+)"/i);
    const wM = block.match(/width="([^"]+)"/i);
    if (!srcM) return block;
    const src = isDark ? srcM[1].replace('-light.svg', '-dark.svg') : srcM[1];
    const wStyle = wM ? `width:${wM[1]};` : '';
    return `<img src="/${src}" style="${wStyle}max-width:100%;height:auto;" />`;
  };
  const cardsDark = readme.replace(/<picture>[\s\S]*?<\/picture>/g, replacePic(true));
  const cardsLight = readme.replace(/<picture>[\s\S]*?<\/picture>/g, replacePic(false));

  const clean = (s) => s
    .replace(/<a href="([^"]+)"/g, '<a href="$1" target="_blank" rel="noopener"')
    .replace(/\n{3,}/g, '\n\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>NgNhatTin-Pie · GitHub Profile Preview (Dark &amp; Light)</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #04070f; color: #e2e8f0; }
    .toolbar { position: sticky; top: 0; z-index: 20; display: flex; gap: 12px; align-items: center; padding: 12px 24px; background: rgba(7, 11, 20, 0.92); backdrop-filter: blur(8px); border-bottom: 1px solid #1b2945; }
    .toolbar h1 { margin: 0; font-size: 15px; font-weight: 700; letter-spacing: 0.02em; }
    .toolbar span { font-size: 12px; color: #8da2c6; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(760px, 1fr)); gap: 28px; padding: 24px; max-width: 1860px; margin: 0 auto; }
    .pane { border-radius: 16px; padding: 22px; border: 1px solid #1e293b; }
    .pane-dark { background: #0d1117; color: #f0f6fc; border-color: #30363d; }
    .pane-light { background: #ffffff; color: #1f2328; border-color: #d0d7de; }
    .pane-label { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; opacity: 0.72; margin-bottom: 14px; }
    .readme-box { max-width: 896px; margin: 0 auto; }
    .readme-box p, .readme-box div { margin: 0 0 10px 0; line-height: 0; }
    .readme-box a { text-decoration: none !important; color: inherit; display: inline; }
    .readme-box img { display: inline-block; vertical-align: top; border: 0; }
  </style>
</head>
<body>
  <div class="toolbar">
    <h1>PieNoir × GitHub Profile README Preview</h1>
    <span>Animated Dual-Theme SVG Cards (GitHub Width 896px · Reduced Motion Supported)</span>
  </div>
  <div class="grid">
    <section class="pane pane-dark">
      <div class="pane-label">GitHub Dark Mode</div>
      <div class="readme-box" id="darkReadme">${clean(cardsDark)}</div>
    </section>
    <section class="pane pane-light">
      <div class="pane-label">GitHub Light Mode</div>
      <div class="readme-box" id="lightReadme">${clean(cardsLight)}</div>
    </section>
  </div>
</body>
</html>`;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  if (url.pathname === '/' || url.pathname === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(buildHtml());
  }
  const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '').replace(/\.\./g, '');
  const fp = path.join(ROOT, rel);
  if (!fs.existsSync(fp) || !fs.statSync(fp).isFile()) {
    res.writeHead(404);
    return res.end('Not found');
  }
  const ext = path.extname(fp).toLowerCase();
  const mime = ext === '.svg' ? 'image/svg+xml' : ext === '.png' ? 'image/png' : 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
  res.end(fs.readFileSync(fp));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`GitHub Profile README preview running at http://127.0.0.1:${PORT}`);
});
