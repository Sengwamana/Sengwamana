import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT) || 4173;
const config = JSON.parse(await fs.readFile(path.join(root, 'profile/config.json'), 'utf8'));
const cardsDir = path.join(root, 'profile/cards');
const files = new Set(await fs.readdir(cardsDir));

const projects = (config.projects || []).slice(0, 4).map((project, index) => ({
  file: `project-${index}`,
  alt: `${project.name}: ${project.description}`,
  link: project.link
}));

const links = [
  ['link-instagram', 'Instagram link button', config.links.instagram],
  ['link-github', 'GitHub link button', config.links.github],
  ['link-linkedin', 'LinkedIn link button', config.links.linkedin],
  ['link-email', 'Email link button', config.links.email]
].filter(([, , href]) => Boolean(href));

function picture(name, theme, { alt, href } = {}) {
  if (!files.has(`${name}-${theme}.svg`)) return '';
  const safeAlt = String(alt || name).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const img = `<img src="profile/cards/${name}-${theme}.svg" alt="${safeAlt}" width="100%">`;
  return href ? `<a href="${String(href).replace(/"/g, '&quot;')}">${img}</a>` : img;
}

function buildTheme(theme) {
  const parts = [];
  parts.push(`<div class="card">${picture('header', theme, { alt: 'Header card' })}</div>`);
  parts.push(`<div class="card">${picture('about', theme, { alt: 'About card' })}</div>`);
  parts.push(`<div class="card">${picture('stack', theme, { alt: 'Stack card' })}</div>`);
  parts.push(`<div class="pair">
    <div>${picture('stats', theme, { alt: 'Stats card' })}</div>
    <div>${picture('languages', theme, { alt: 'Languages card' })}</div>
  </div>`);
  parts.push(`<div class="card">${picture('streak', theme, { alt: 'Streak card' })}</div>`);
  parts.push(`<div class="card">${picture('projects-heading', theme, { alt: 'Projects heading card' })}</div>`);
  parts.push(`<div class="pair">
    ${projects.map((project) => `<div>${picture(project.file, theme, { alt: project.alt, href: project.link })}</div>`).join('\n    ')}
  </div>`);
  parts.push(`<div class="links">
    ${links.map(([name, alt, href]) => `<div>${picture(name, theme, { alt, href })}</div>`).join('\n    ')}
  </div>`);
  parts.push(`<div class="card">${picture('footer', theme, { alt: 'Footer card' })}</div>`);
  return parts.join('\n');
}

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${config.name} - profile cards preview</title>
<style>
  :root { color-scheme: dark; --page: #0d1117; --text: #e6edf3; --muted: #8b949e; --border: #30363d; --button: #21262d; --buttonActive: #F7A400; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--page); color: var(--text); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
  .toolbar { position: sticky; top: 0; z-index: 10; display: flex; flex-wrap: wrap; align-items: center; gap: 10px 18px; padding: 12px 20px; background: rgba(13, 17, 23, .94); border-bottom: 1px solid var(--border); backdrop-filter: blur(8px); }
  .toolbar h1 { margin: 0; font-size: 15px; font-weight: 700; }
  .toolbar p { margin: 0; font-size: 12px; color: var(--muted); }
  .spacer { flex: 1 1 auto; }
  .switch { display: inline-flex; border: 1px solid var(--border); border-radius: 8px; overflow: hidden; }
  .switch button { appearance: none; border: 0; background: var(--button); color: var(--text); padding: 7px 13px; font: inherit; font-size: 12px; cursor: pointer; }
  .switch button + button { border-left: 1px solid var(--border); }
  .switch button[aria-pressed="true"] { background: var(--buttonActive); color: #14152F; }
  .switch button:focus-visible { outline: 2px solid #fff; outline-offset: -2px; }
  .preview { display: none; padding: 28px 0 72px; }
  .preview.active { display: block; }
  .preview[data-view="light"] { background: #ffffff; }
  .preview[data-view="dark"] { background: #0d1117; }
  .label { width: 1012px; max-width: calc(100% - 32px); margin: 0 auto 12px; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: var(--muted); }
  .preview[data-view="light"] .label { color: #57606a; }
  .readme { width: 1012px; max-width: calc(100% - 32px); margin: 0 auto; }
  .card { margin: 0 0 16px; line-height: 0; }
  .card img, .pair img, .links img { display: block; width: 100%; height: auto; }
  .pair { display: flex; align-items: flex-start; gap: 2%; margin-bottom: 16px; }
  .pair > div { flex: 1 1 49%; min-width: 0; line-height: 0; }
  .links { display: flex; align-items: flex-start; gap: 2.6667%; margin-bottom: 16px; }
  .links > div { flex: 0 0 23%; min-width: 0; line-height: 0; }
  @media (max-width: 720px) {
    .pair { flex-wrap: wrap; }
    .pair > div { flex-basis: 100%; }
    .links { gap: 2%; }
    .links > div { flex-basis: 48%; margin-bottom: 8px; }
  }
</style>
</head>
<body>
<header class="toolbar">
  <h1>${config.name} / profile cards</h1>
  <p>1012px GitHub README width. Every card loops every 12 seconds.</p>
  <span class="spacer"></span>
  <div class="switch" role="group" aria-label="Preview theme">
    <button type="button" data-mode="both" aria-pressed="true">Both</button>
    <button type="button" data-mode="light" aria-pressed="false">Light</button>
    <button type="button" data-mode="dark" aria-pressed="false">Dark</button>
  </div>
</header>
<section class="preview active" data-view="light">
  <div class="label">Light / prefers-color-scheme: light</div>
  <div class="readme">
${buildTheme('light')}
  </div>
</section>
<section class="preview active" data-view="dark">
  <div class="label">Dark / prefers-color-scheme: dark</div>
  <div class="readme">
${buildTheme('dark')}
  </div>
</section>
<script>
  const buttons = [...document.querySelectorAll('.switch button')];
  const views = [...document.querySelectorAll('.preview')];
  const show = (mode) => {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    for (const view of views) view.classList.toggle('active', mode === 'both' || view.dataset.view === mode);
  };
  for (const button of buttons) button.addEventListener('click', () => show(button.dataset.mode));
  const requested = new URLSearchParams(location.search).get('theme');
  if (requested === 'light' || requested === 'dark') show(requested);
</script>
</body>
</html>`;

const types = {
  '.svg': 'image/svg+xml; charset=utf-8',
  '.html': 'text/html; charset=utf-8'
};

const server = http.createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    if (urlPath === '/' || urlPath === '/index.html') {
      res.writeHead(200, { 'Content-Type': types['.html'], 'Cache-Control': 'no-store' });
      res.end(html);
      return;
    }

    const filePath = path.resolve(root, `.${urlPath}`);
    const cardsRoot = path.join(root, 'profile', 'cards');
    if (!filePath.startsWith(cardsRoot + path.sep)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    const data = await fs.readFile(filePath);
    res.writeHead(200, {
      'Content-Type': types[path.extname(filePath)] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(data);
  } catch (error) {
    res.writeHead(error.code === 'ENOENT' ? 404 : 500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(error.code === 'ENOENT' ? 'Not found' : 'Server error');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Preview running at http://127.0.0.1:${port}`);
});
