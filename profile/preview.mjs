import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const port = Number(process.env.PORT || 4173);
const types = {
  '.svg': 'image/svg+xml',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
};

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Profile cards preview</title>
<style>
  body { margin:0; background:#0d1117; color:#c9d1d9; font-family:ui-monospace,SFMono-Regular,Menlo,monospace; }
  .wrap { max-width:900px; margin:0 auto; padding:24px 16px 80px; }
  h1 { font-size:18px; font-weight:600; margin:0 0 4px; color:#f0f6fc; }
  p { margin:0 0 20px; color:#8b949e; font-size:13px; }
  .theme { margin:0 0 40px; }
  .theme h2 { font-size:14px; color:#8b949e; border-bottom:1px solid #30363d; padding-bottom:8px; margin:0 0 16px; }
  .card { margin-bottom:16px; }
  .pair { display:flex; gap:2%; margin-bottom:16px; }
  .pair > * { flex:1 1 49%; min-width:0; }
  .links { display:flex; flex-wrap:wrap; gap:2%; margin-bottom:16px; }
  .links > * { flex:0 0 23%; min-width:0; }
  img { display:block; width:100%; }
  .darkbg { background:#140A0B; padding:12px; border-radius:8px; }
  .lightbg { background:#FBF3EC; padding:12px; border-radius:8px; }
  code { color:#79c0ff; }
</style>
</head>
<body>
<div class="wrap">
  <h1>Profile cards preview</h1>
  <p>Emulating GitHub README width (900px). Toggle your OS theme — the README switches automatically; below both themes are shown side by side.</p>
  ${['light','dark'].map(t => `
  <section class="theme">
    <h2>${t.toUpperCase()}</h2>
    <div class="${t}bg">
      <div class="card"><img src="/profile/cards/header-${t}.svg" alt="Header card"></div>
      <div class="card"><img src="/profile/cards/about-${t}.svg" alt="About card"></div>
      <div class="card"><img src="/profile/cards/stack-${t}.svg" alt="Stack card"></div>
      <div class="pair">
        <img src="/profile/cards/stats-${t}.svg" alt="Stats card">
        <img src="/profile/cards/languages-${t}.svg" alt="Languages card">
      </div>
      <div class="card"><img src="/profile/cards/streak-${t}.svg" alt="Streak card"></div>
      <div class="card"><img src="/profile/cards/projects-heading-${t}.svg" alt="Projects heading"></div>
      <div class="pair">
        ${[0,1,2,3].map(i=>`<img src="/profile/cards/project-${i}-${t}.svg" alt="Project ${i+1}">`).join('')}
      </div>
      <div class="links">
        ${['instagram','github','linkedin','email'].map(l=>`<img src="/profile/cards/link-${l}-${t}.svg" alt="${l} link">`).join('')}
      </div>
      <div class="card"><img src="/profile/cards/footer-${t}.svg" alt="Footer card"></div>
    </div>
  </section>`).join('')}
</div>
</body>
</html>`;

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (urlPath === '/') {
    res.writeHead(200, { 'Content-Type': types['.html'] });
    res.end(html);
    return;
  }
  const filePath = path.join(root, urlPath);
  if (!filePath.startsWith(root)) { res.writeHead(403); res.end(); return; }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Preview running at http://localhost:${port}`);
});
