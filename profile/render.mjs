import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const root = process.cwd();
const config = JSON.parse(await fs.readFile(path.join(root, 'profile/config.json'), 'utf8'));

let github = null;
try {
  github = JSON.parse(await fs.readFile(path.join(root, 'profile/data/github.json'), 'utf8'));
} catch {
  github = null;
}

const W = 1280;
const H = 630;
const THEMES = {
  light: {
    name: 'light',
    bg: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    muted: '#7A5E5A',
    accent: '#E1141A',
    shades: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'], // empty->full (index 0 is empty)
    shades7: ['#FBF3EC', '#F1E2DD', '#F7C6BF', '#F2A39B', '#F08A80', '#E1141A', '#9A0B10'],
  },
  dark: {
    name: 'dark',
    bg: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    muted: '#A98F8B',
    accent: '#E1141A',
    shades: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    shades7: ['#140A0B', '#24100F', '#5A0D12', '#7A1016', '#9A1218', '#E1141A', '#FF5A5E'],
  }
};

const SAMPLE = {
  user: { login: config.username, name: config.name, followers: 45, publicRepos: 215, pullRequests: 120, issues: 34, stars: 232 },
  contributions: {
    total: 1284,
    commits: 860,
    pullRequests: 120,
    issues: 34,
    restricted: 0,
    days: (() => {
      const days = [];
      const end = new Date();
      end.setUTCHours(0,0,0,0);
      for (let i = 370; i >= 0; i--) {
        const d = new Date(end); d.setUTCDate(d.getUTCDate() - i);
        const base = [0,0,1,2,3,1,0,2,4,1,0,0,3,2,1,5,2,0,1,3][d.getUTCDay() + (d.getUTCDate()%13)];
        const count = Math.max(0, base + (d.getUTCDate()%5===0?3:0) - (i>20&&i<35? -2:0));
        days.push({ date: d.toISOString().slice(0,10), contributionCount: count, weekday: d.getUTCDay() });
      }
      return days;
    })(),
    weeks: []
  },
  streak: { current: 7, longest: 21, longestStart: '2026-09-01', longestEnd: '2026-09-21' },
  languages: [
    { name: 'TypeScript', color: '#3178c6', size: 40, percent: 40 },
    { name: 'JavaScript', color: '#f1e05a', size: 25, percent: 25 },
    { name: 'Python', color: '#3572A5', size: 12, percent: 12 },
    { name: 'Solidity', color: '#AA6746', size: 8, percent: 8 },
    { name: 'HTML', color: '#e34c26', size: 7, percent: 7 },
    { name: 'CSS', color: '#563d7c', size: 5, percent: 5 },
    { name: 'Rust', color: '#dea584', size: 3, percent: 3 },
  ]
};
// build weeks from sample days
(function buildSampleWeeks() {
  const days = SAMPLE.contributions.days;
  const weeks = [];
  let week = [];
  // pad start
  const firstDay = new Date(days[0].date + 'T00:00:00Z').getUTCDay();
  for (let i=0;i<firstDay;i++) week.push({ date: '', contributionCount: 0, weekday: i });
  for (const d of days) {
    week.push(d);
    if (week.length === 7) { weeks.push({ contributionDays: week }); week = []; }
  }
  if (week.length) { while(week.length<7) week.push({date:'',contributionCount:0,weekday:week.length}); weeks.push({contributionDays: week}); }
  SAMPLE.contributions.weeks = weeks;
})();

const data = github || SAMPLE;
const isSample = !github;

function esc(s='') {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

function clamp(n,a,b){ return Math.max(a, Math.min(b,n)); }

function hashText(str) {
  return createHash('sha1').update(str).digest('hex').slice(0,7);
}

function fontPath() {
  // @fontsource/jetbrains-mono ships woff2; subset-font supports woff2
  return path.join(root, 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2');
}

const fontCache = new Map();
async function fontDataUri(text) {
  const chars = [...new Set(String(text).replace(/\s+/g,' '))].sort().join('');
  const key = chars;
  if (fontCache.has(key)) return fontCache.get(key);
  const src = await fs.readFile(fontPath());
  // subset-font returns a Buffer/ArrayBuffer
  let subset;
  try {
    subset = await subsetFont(src, chars, { targetFormat: 'woff2' });
  } catch {
    // fallback: include whole font if subset fails
    subset = src;
  }
  const b64 = Buffer.from(subset).toString('base64');
  const uri = `data:font/woff2;base64,${b64}`;
  fontCache.set(key, uri);
  return uri;
}

function fontFaceCss(uri) {
  return `@font-face{font-family:'JBM';src:url('${uri}') format('woff2');font-weight:400;font-style:normal;font-display:block;}`;
}

// 5x7 pixel font (A-Z, 0-9, space, dash, dot, underscore, >)
const PIX = {
  'A':["01110","10001","10001","11111","10001","10001","10001"],
  'B':["11110","10001","11110","10001","10001","10001","11110"],
  'C':["01111","10000","10000","10000","10000","10000","01111"],
  'D':["11110","10001","10001","10001","10001","10001","11110"],
  'E':["11111","10000","10000","11110","10000","10000","11111"],
  'F':["11111","10000","10000","11110","10000","10000","10000"],
  'G':["01111","10000","10000","10011","10001","10001","01111"],
  'H':["10001","10001","10001","11111","10001","10001","10001"],
  'I':["11111","00100","00100","00100","00100","00100","11111"],
  'J':["00111","00010","00010","00010","00010","10010","01100"],
  'K':["10001","10010","11100","10010","10001","10001","10001"],
  'L':["10000","10000","10000","10000","10000","10000","11111"],
  'M':["10001","11011","10101","10101","10001","10001","10001"],
  'N':["10001","11001","10101","10011","10001","10001","10001"],
  'O':["01110","10001","10001","10001","10001","10001","01110"],
  'P':["11110","10001","10001","11110","10000","10000","10000"],
  'Q':["01110","10001","10001","10001","10101","10010","01101"],
  'R':["11110","10001","10001","11110","10010","10001","10001"],
  'S':["01111","10000","10000","01110","00001","00001","11110"],
  'T':["11111","00100","00100","00100","00100","00100","00100"],
  'U':["10001","10001","10001","10001","10001","10001","01110"],
  'V':["10001","10001","10001","10001","10001","01010","00100"],
  'W':["10001","10001","10001","10101","10101","10101","01010"],
  'X':["10001","10001","01010","00100","01010","10001","10001"],
  'Y':["10001","10001","01010","00100","00100","00100","00100"],
  'Z':["11111","00001","00010","00100","01000","10000","11111"],
  '0':["01110","10001","10011","10101","11001","10001","01110"],
  '1':["00100","01100","00100","00100","00100","00100","01110"],
  '2':["01110","10001","00001","00110","01000","10000","11111"],
  '3':["11110","00001","00001","01110","00001","00001","11110"],
  '4':["00010","00110","01010","10010","11111","00010","00010"],
  '5':["11111","10000","11110","00001","00001","10001","01110"],
  '6':["01110","10000","10000","11110","10001","10001","01110"],
  '7':["11111","00001","00010","00100","01000","01000","01000"],
  '8':["01110","10001","10001","01110","10001","10001","01110"],
  '9':["01110","10001","10001","01111","00001","00001","01110"],
  ' ':["00000","00000","00000","00000","00000","00000","00000"],
  '-':["00000","00000","00000","11111","00000","00000","00000"],
  '.':["00000","00000","00000","00000","00000","00110","00110"],
  '_':["00000","00000","00000","00000","00000","00000","11111"],
  '>':["01000","00100","00010","00001","00010","00100","01000"],
};

function pixelText(text) {
  const t = String(text).toUpperCase();
  const rows = Array.from({length:7}, () => []);
  for (const ch of t) {
    const g = PIX[ch] || PIX[' '];
    for (let r=0;r<7;r++) rows[r].push(...g[r].split('').map(Number));
    for (let r=0;r<7;r++) rows[r].push(0); // gap
  }
  // trim trailing gap col
  for (let r=0;r<7;r++) if (rows[r].length) rows[r].pop();
  return rows;
}

function iconSlug(name) {
  const map = {
    'TypeScript': 'siTypescript',
    'JavaScript': 'siJavascript',
    'React': 'siReact',
    'Next.js': 'siNextdotjs',
    'Node.js': 'siNodedotjs',
    'Express': 'siExpress',
    'MongoDB': 'siMongodb',
    'Python': 'siPython',
    'Solidity': 'siSolidity',
    'Rust': 'siRust',
    'Tailwind CSS': 'siTailwindcss',
    'React Native': 'siReact',
    'Git': 'siGit',
    'Linux': 'siLinux',
    'Docker': 'siDocker',
    'Hardhat': 'siHardhat',
    'GitHub': 'siGithub',
    'Instagram': 'siInstagram',
    'LinkedIn': 'siLinkedin',
    'Gmail': 'siGmail',
    'Email': 'siGmail',
  };
  const key = map[name];
  if (key && simpleIcons[key]) return simpleIcons[key];
  // try to find by slug
  const slug = name.toLowerCase().replace(/[^a-z0-9]/g,'');
  for (const k of Object.keys(simpleIcons)) {
    if (!k.startsWith('si')) continue;
    const icon = simpleIcons[k];
    if (icon && icon.slug === slug) return icon;
  }
  return null;
}

function iconSvgPath(name) {
  const icon = iconSlug(name);
  if (icon) return { path: icon.path, hex: '#' + icon.hex, title: icon.title };
  return null;
}

function roundedRect(x,y,w,h,r,fill,extra='') {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
}

function sqAnimClass() { return 'sq'; }

function animStyle(delay, dur=12) {
  return `style="--d:${delay.toFixed(3)}s;--dur:${dur}s"`;
}

async function svgShell({w,h,theme,body,extraCss='',chars=''}) {
  // Only subset the letters this card actually uses.
  const autoChars = String(body).replace(/<[^>]+>/g,' ').replace(/&[a-zA-Z#0-9]+;/g,' ');
  const uri = await fontDataUri(chars + autoChars);
  const dur = 12;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">
<defs>
  <style>
    ${fontFaceCss(uri)}
    :root { --dur: ${dur}s; }
    text { font-family: 'JBM', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .sq { opacity: 1; transform-box: fill-box; transform-origin: center; animation: pop var(--dur) linear infinite; animation-delay: var(--d, 0s); }
    @keyframes pop {
      0% { opacity: 0; transform: scale(0.2); }
      8% { opacity: 1; transform: scale(1); }
      72% { opacity: 1; transform: scale(1); }
      88% { opacity: 0; transform: scale(0.2); }
      100% { opacity: 0; transform: scale(0.2); }
    }
    .draw { stroke-dasharray: var(--len); stroke-dashoffset: var(--len); animation: drawline var(--dur) linear infinite; animation-delay: var(--d,0s); }
    @keyframes drawline {
      0% { stroke-dashoffset: var(--len); opacity: 0; }
      5% { opacity: 1; }
      15%, 72% { stroke-dashoffset: 0; opacity: 1; }
      88%, 100% { stroke-dashoffset: var(--len); opacity: 0; }
    }
    .fade { opacity: 1; animation: fadein var(--dur) linear infinite; animation-delay: var(--d,0s); }
    @keyframes fadein {
      0% { opacity: 0; transform: translateY(6px); }
      8%, 72% { opacity: 1; transform: translateY(0); }
      88%, 100% { opacity: 0; transform: translateY(6px); }
    }
    .sweep { animation: sweepmove var(--dur) linear infinite; }
    @keyframes sweepmove {
      0% { transform: translateX(0); opacity: 0; }
      10% { opacity: 0; }
      15% { opacity: 0.9; transform: translateX(0); }
      40% { opacity: 0.9; transform: translateX(calc(var(--sw) * 1.4)); }
      50% { opacity: 0; transform: translateX(calc(var(--sw) * 1.6)); }
      100% { opacity: 0; transform: translateX(calc(var(--sw) * 1.6)); }
    }
    @media (prefers-reduced-motion: reduce) {
      .sq, .draw, .fade, .sweep { animation: none !important; opacity: 1 !important; transform: none !important; stroke-dashoffset: 0 !important; }
    }
    ${extraCss}
  </style>
</defs>
<rect x="0" y="0" width="${w}" height="${h}" rx="18" fill="${theme.bg}"/>
<rect x="0.5" y="0.5" width="${w-1}" height="${h-1}" rx="18" fill="none" stroke="${theme.border}"/>
${body}
</svg>`;
}

function cardFrame(w,h,theme) {
  // subtle inner grid background
  let g = '';
  const step = 20;
  for (let x=step; x<w; x+=step) g += `<line x1="${x}" y1="1" x2="${x}" y2="${h-1}" stroke="${theme.border}" stroke-opacity="0.25"/>`;
  for (let y=step; y<h; y+=step) g += `<line x1="1" y1="${y}" x2="${w-1}" y2="${y}" stroke="${theme.border}" stroke-opacity="0.25"/>`;
  return `<g>${g}</g>`;
}

async function renderHeader(theme) {
  const w = 1280, h = 420;
  const name = (config.name || 'EMERAN').toUpperCase().slice(0,8);
  const photoPath = path.join(root, config.photo || 'profile/avatar.png');

  // Prepare photo grid 40x40
  let pixels = [];
  try {
    const img = sharp(photoPath).resize(40, 40, { fit: 'cover', position: 'attention' }).greyscale().raw();
    const { data, info } = await img.toBuffer({ resolveWithObject: true });
    pixels = Array.from(data); // grayscale 0-255
  } catch (e) {
    // fallback: empty
    pixels = Array.from({length:1600}, () => 240);
  }

  // Map to 7 shades. Darker = stronger accent. Light background -> empty.
  // Determine background threshold from corners
  const cornerVals = [pixels[0], pixels[39], pixels[1560], pixels[1599]].filter(v=>v!=null);
  const bgAvg = cornerVals.reduce((a,b)=>a+b,0)/(cornerVals.length||1);
  const bgThresh = Math.min(245, bgAvg + 15);
  function shadeFor(v) {
    if (v >= bgThresh) return 0; // empty/background
    // map 0..bgThresh to 6..1
    const t = 1 - (v / bgThresh); // 0 light, 1 dark
    const idx = 1 + Math.floor(t * 6); // 1..6
    return clamp(idx, 1, 6);
  }

  // Photo placement
  const gridSize = 40;
  const cell = 8;
  const gap = 2;
  const photoW = gridSize * (cell + gap) - gap;
  const photoH = photoW;
  const photoX = 70;
  const photoY = Math.round((h - photoH) / 2);

  let photo = `<g transform="translate(${photoX},${photoY})">`;
  // background plate
  photo += roundedRect(-14,-14,photoW+28,photoH+28,14, theme.name==='light' ? '#F6EAE6' : '#1B0D0E');
  for (let y=0;y<gridSize;y++) {
    for (let x=0;x<gridSize;x++) {
      const v = pixels[y*gridSize+x] ?? 255;
      const si = shadeFor(v);
      const fill = theme.shades7[si];
      const px = x*(cell+gap);
      const py = y*(cell+gap);
      const delay = (x*0.02 + y*0.015) % 1.2; // ripple
      photo += `<rect class="sq" ${animStyle(delay,12)} x="${px}" y="${py}" width="${cell}" height="${cell}" rx="2" fill="${fill}"/>`;
    }
  }
  photo += `</g>`;

  // Name pixel grid on right
  const nameRows = pixelText(name); // 7 rows
  const cols = nameRows[0].length;
  // Build a background grid (random contribution graph) that covers name area
  const nameCell = 10;
  const nameGap = 3;
  const nameGridX = 560;
  const nameGridY = 90;
  const nameGridW = cols * (nameCell + nameGap);
  const nameGridH = 7 * (nameCell + nameGap);

  // background contribution grid behind name (a bit larger)
  let nameBg = `<g transform="translate(${nameGridX - 20},${nameGridY - 20})">`;
  const bgCols = Math.ceil((nameGridW + 40) / (nameCell+nameGap));
  const bgRows = 7 + 4;
  for (let y=0;y<bgRows;y++) {
    for (let x=0;x<bgCols;x++) {
      const r = (x*7 + y*13 + 3) % 10;
      const level = r === 0 ? 4 : r < 3 ? 1 : r < 5 ? 2 : r < 7 ? 0 : 1;
      const fill = theme.shades[level] || theme.shades[0];
      const px = x*(nameCell+nameGap);
      const py = y*(nameCell+nameGap);
      const delay = (x*0.03 + y*0.02);
      nameBg += `<rect class="sq" ${animStyle(delay,12)} x="${px}" y="${py}" width="${nameCell}" height="${nameCell}" rx="2" fill="${fill}" opacity="0.55"/>`;
    }
  }
  nameBg += `</g>`;

  // name squares (light up left to right)
  let nameFg = `<g transform="translate(${nameGridX},${nameGridY})">`;
  for (let y=0;y<7;y++) {
    for (let x=0;x<cols;x++) {
      const on = nameRows[y][x] === 1;
      const fill = on ? theme.accent : 'transparent';
      const px = x*(nameCell+nameGap);
      const py = y*(nameCell+nameGap);
      if (on) {
        const delay = 0.2 + x * 0.025 + y * 0.005; // left to right
        nameFg += `<rect class="sq" ${animStyle(delay,12)} x="${px}" y="${py}" width="${nameCell}" height="${nameCell}" rx="2" fill="${fill}"/>`;
      } else {
        // faint empty cell
        nameFg += `<rect x="${px}" y="${py}" width="${nameCell}" height="${nameCell}" rx="2" fill="${theme.shades[0]}" opacity="0.25"/>`;
      }
    }
  }
  // soft light sweep across name
  nameFg += `<defs>
    <linearGradient id="sweep-${theme.name}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0"/>
      <stop offset="45%" stop-color="#FFFFFF" stop-opacity="0.0"/>
      <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.35"/>
      <stop offset="55%" stop-color="#FFFFFF" stop-opacity="0.0"/>
      <stop offset="100%" stop-color="${theme.accent}" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="nameClip-${theme.name}">
      <rect x="0" y="0" width="${nameGridW}" height="${nameGridH}" rx="2"/>
    </clipPath>
  </defs>`;
  // sweeping highlight rectangle (CSS animation only)
  nameFg += `<g clip-path="url(#nameClip-${theme.name})">
    <g class="sweep" style="--sw:${nameGridW}px">
      <rect x="-${nameGridW}" y="0" width="${nameGridW*2}" height="${nameGridH}" fill="url(#sweep-${theme.name})" />
    </g>
  </g>`;
  nameFg += `</g>`;

  // Role and location
  const roleY = nameGridY + nameGridH + 55;
  const role = esc(config.role || '');
  const loc = esc(config.location || '');
  const meta = `<g class="fade" ${animStyle(1.2,12)}>
    <text x="${nameGridX}" y="${roleY}" font-size="28" fill="${theme.text}">${role}</text>
    <text x="${nameGridX}" y="${roleY + 42}" font-size="20" fill="${theme.muted}">${loc}</text>
  </g>`;

  // small accent label
  const label = `<g class="fade" ${animStyle(0.4,12)}>
    <text x="${nameGridX}" y="${nameGridY - 28}" font-size="16" fill="${theme.muted}" letter-spacing="4">GITHUB PROFILE</text>
  </g>`;

  const body = `
    ${cardFrame(w,h,theme)}
    ${photo}
    ${nameBg}
    ${nameFg}
    ${label}
    ${meta}
  `;
  return svgShell({w,h,theme,body, chars: name + config.role + config.location + 'GITHUB PROFILE'});
}

async function renderAbout(theme) {
  const w = 1280, h = 360;
  const items = (config.about || []).slice(0, 6);
  const x0 = 90;
  const y0 = 90;
  const lineH = 56;
  const dotR = 7;

  // vertical branch line
  const lineTop = y0;
  const lineBottom = y0 + (items.length - 1) * lineH;
  const lineLen = lineBottom - lineTop;

  let g = cardFrame(w,h,theme);
  // title
  g += `<text class="fade" ${animStyle(0.1,12)} x="${x0}" y="52" font-size="18" fill="${theme.muted}" letter-spacing="3">ABOUT / GIT LOG</text>`;

  // branch line
  g += `<line x1="${x0}" y1="${lineTop}" x2="${x0}" y2="${lineBottom}" stroke="${theme.shades[2]}" stroke-width="3" stroke-linecap="round" class="draw" style="--len:${lineLen};--d:0.2s;--dur:12s"/>`;

  items.forEach((item, i) => {
    const y = y0 + i * lineH;
    const hash = hashText(item.message + '|' + item.date);
    const isHead = i === 0;
    const msg = esc(item.message);
    const date = esc(item.date);
    const delay = 0.35 + i * 0.45;
    const dotFill = isHead ? theme.accent : theme.shades[3];
    const hashColor = theme.accent;
    const headTag = isHead ? `<tspan fill="${theme.muted}"> (</tspan><tspan fill="${theme.accent}">HEAD -&gt; main</tspan><tspan fill="${theme.muted}">)</tspan>` : '';

    // node dot (square-ish circle)
    g += `<g class="sq" ${animStyle(delay,12)}>
      <circle cx="${x0}" cy="${y}" r="${dotR}" fill="${dotFill}"/>
      <circle cx="${x0}" cy="${y}" r="${dotR-3}" fill="${theme.bg}"/>
      <circle cx="${x0}" cy="${y}" r="${dotR-5}" fill="${dotFill}"/>
    </g>`;
    // connector
    g += `<line x1="${x0+10}" y1="${y}" x2="${x0+28}" y2="${y}" stroke="${theme.shades[2]}" stroke-width="2" class="draw" style="--len:18;--d:${(delay+0.05).toFixed(2)}s;--dur:12s"/>`;
    // text
    g += `<g class="fade" ${animStyle(delay+0.08,12)}>
      <text x="${x0+40}" y="${y+6}" font-size="20" fill="${theme.muted}">*</text>
      <text x="${x0+65}" y="${y+6}" font-size="20" fill="${hashColor}">${hash}</text>
      <text x="${x0+165}" y="${y+6}" font-size="20" fill="${theme.text}">${msg}${headTag}</text>
      <text x="${w-90}" y="${y+6}" font-size="18" fill="${theme.muted}" text-anchor="end">${date}</text>
    </g>`;
  });

  return svgShell({w,h,theme,body:g, chars: items.map(i=>i.message+i.date).join('') + 'ABOUT / GIT LOGHEAD -> main*'});
}

async function renderStack(theme) {
  const w = 1280, h = 420;
  const items = (config.stack || []).slice(0,16);
  const cols = 8;
  const rows = Math.ceil(items.length / cols);
  const tile = 112;
  const gap = 18;
  const gridW = cols * tile + (cols-1)*gap;
  const gridH = rows * tile + (rows-1)*gap;
  const startX = Math.round((w - gridW)/2);
  const startY = 90;

  let g = cardFrame(w,h,theme);
  g += `<text class="fade" ${animStyle(0.1,12)} x="${startX}" y="58" font-size="18" fill="${theme.muted}" letter-spacing="3">STACK</text>`;

  items.forEach((name, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (tile + gap);
    const y = startY + row * (tile + gap);
    const delay = 0.2 + i * 0.12;
    const icon = iconSvgPath(name);
    const iconColor = theme.text;
    const label = esc(name.length > 11 ? name.slice(0,10) + '…' : name);

    // tile bg
    g += `<g class="sq" ${animStyle(delay,12)}>`;
    g += roundedRect(x,y,tile,tile,14, theme.name==='light' ? '#F6EAE6' : '#1B0D0E');
    g += `<rect x="${x+0.5}" y="${y+0.5}" width="${tile-1}" height="${tile-1}" rx="14" fill="none" stroke="${theme.border}"/>`;

    // icon
    const ix = x + tile/2 - 16;
    const iy = y + 24;
    if (icon) {
      g += `<g transform="translate(${ix},${iy}) scale(1.33)"><path d="${icon.path}" fill="${iconColor}" fill-opacity="0.9"/></g>`;
    } else {
      // simple line icon fallback
      g += `<g transform="translate(${x+tile/2-16},${y+24})" stroke="${iconColor}" stroke-width="1.8" fill="none" stroke-linecap="round">
        <rect x="2" y="2" width="28" height="28" rx="6"/>
        <path d="M8 22l5-7 4 4 3-4 4 7"/>
        <circle cx="11" cy="10" r="2"/>
      </g>`;
    }

    // label
    g += `<text x="${x + tile/2}" y="${y + tile - 18}" font-size="13" fill="${theme.muted}" text-anchor="middle">${label}</text>`;
    g += `</g>`;
  });

  return svgShell({w,h,theme,body:g, chars: items.join('') + 'STACK'});
}

async function renderStats(theme) {
  const w = 630, h = 420;
  const stats = [
    { label: 'Commits', value: data.contributions?.commits ?? SAMPLE.contributions.commits },
    { label: 'PRs', value: data.contributions?.pullRequests ?? SAMPLE.contributions.pullRequests },
    { label: 'Issues', value: data.contributions?.issues ?? SAMPLE.contributions.issues },
    { label: 'Stars', value: data.user?.stars ?? SAMPLE.user.stars },
    { label: 'Repos', value: data.user?.publicRepos ?? SAMPLE.user.publicRepos },
  ];
  const maxVal = Math.max(...stats.map(s=>s.value), 1);
  // log scale for height
  const maxLog = Math.log10(maxVal + 1);
  const towerMaxH = 200;
  const blockH = 16;
  const blockGap = 4;
  const towerW = 70;
  const gap = 28;
  const totalW = stats.length * towerW + (stats.length-1)*gap;
  const startX = Math.round((w - totalW)/2);
  const baseY = 320;

  let g = cardFrame(w,h,theme);
  g += `<text class="fade" ${animStyle(0.1,12)} x="40" y="52" font-size="18" fill="${theme.muted}" letter-spacing="3">STATS</text>`;
  if (isSample) g += `<text x="${w-40}" y="52" font-size="12" fill="${theme.muted}" text-anchor="end" opacity="0.8">Sample data</text>`;

  stats.forEach((s, i) => {
    const x = startX + i * (towerW + gap);
    const logH = (Math.log10(s.value + 1) / maxLog) * towerMaxH;
    const blocks = Math.max(1, Math.round(logH / (blockH + blockGap)));
    // tower blocks drop in
    for (let b=0; b<blocks; b++) {
      const by = baseY - b * (blockH + blockGap) - blockH;
      const delay = 0.3 + i * 0.12 + (blocks - 1 - b) * 0.05; // drop from top
      const shade = theme.shades[Math.min(4, 1 + Math.floor((b/blocks)*4))];
      g += `<rect class="sq" ${animStyle(delay,12)} x="${x}" y="${by}" width="${towerW}" height="${blockH}" rx="4" fill="${shade}"/>`;
    }
    // number on top
    const topY = baseY - blocks * (blockH + blockGap) - 10;
    g += `<text class="fade" ${animStyle(0.5 + i*0.12,12)} x="${x + towerW/2}" y="${topY}" font-size="22" fill="${theme.text}" text-anchor="middle" font-weight="700">${s.value}</text>`;
    // label
    g += `<text class="fade" ${animStyle(0.4 + i*0.12,12)} x="${x + towerW/2}" y="${baseY + 30}" font-size="14" fill="${theme.muted}" text-anchor="middle">${s.label}</text>`;
  });

  // baseline
  g += `<line x1="${startX-10}" y1="${baseY+2}" x2="${startX+totalW+10}" y2="${baseY+2}" stroke="${theme.border}" stroke-width="2"/>`;

  return svgShell({w,h,theme,body:g, chars: 'STATSCommitsPRsIssuesStarsReposSample data' + stats.map(s=>s.value).join('')});
}

async function renderLanguages(theme) {
  const w = 630, h = 420;
  const langs = (data.languages && data.languages.length ? data.languages : SAMPLE.languages).slice(0,10);
  const totalPct = langs.reduce((s,l)=>s+l.percent,0) || 100;
  // normalize to 100 squares
  const cells = [];
  langs.forEach((l, li) => {
    const n = Math.max(1, Math.round((l.percent/totalPct)*100));
    for (let i=0;i<n && cells.length<100;i++) cells.push({ lang: l, li });
  });
  while(cells.length<100) cells.push({ lang: langs[langs.length-1], li: langs.length-1 });

  const cell = 22, gap = 4;
  const gridX = 40, gridY = 82;
  const gridW = 10*(cell+gap)-gap;
  const legendX = gridX + gridW + 35;

  let g = cardFrame(w,h,theme);
  g += `<text class="fade" ${animStyle(0.1,12)} x="40" y="52" font-size="18" fill="${theme.muted}" letter-spacing="3">LANGUAGES</text>`;
  if (isSample) g += `<text x="${w-40}" y="52" font-size="12" fill="${theme.muted}" text-anchor="end" opacity="0.8">Sample data</text>`;

  // grid
  cells.forEach((c, i) => {
    const x = gridX + (i%10)*(cell+gap);
    const y = gridY + Math.floor(i/10)*(cell+gap);
    const delay = 0.2 + i*0.012;
    // use theme shades tinted by language color? Use language color directly but muted in light
    const fill = c.lang.color || theme.accent;
    g += `<rect class="sq" ${animStyle(delay,12)} x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" fill="${fill}" opacity="0.92"/>`;
  });

  // legend
  langs.forEach((l, i) => {
    const y = gridY + i*26;
    const pct = Math.round((l.percent/totalPct)*100);
    const delay = 0.35 + i*0.1;
    g += `<g class="fade" ${animStyle(delay,12)}>
      <rect x="${legendX}" y="${y-12}" width="12" height="12" rx="3" fill="${l.color || theme.accent}"/>
      <text x="${legendX+20}" y="${y-1}" font-size="14" fill="${theme.text}">${esc(l.name)}</text>
      <text x="${w-40}" y="${y-1}" font-size="14" fill="${theme.muted}" text-anchor="end">${pct}%</text>
    </g>`;
  });

  return svgShell({w,h,theme,body:g, chars: 'LANGUAGES' + langs.map(l=>l.name).join('') + (isSample?'Sample data':'')});
}

async function renderStreak(theme) {
  const w = 1280, h = 420;
  const weeks = (data.contributions?.weeks && data.contributions.weeks.length ? data.contributions.weeks : SAMPLE.contributions.weeks).slice(-53);
  const cell = 16, gap = 4;
  const gridX = 50, gridY = 110;
  const cols = weeks.length || 53;
  const gridW = cols * (cell+gap) - gap;
  const gridH = 7 * (cell+gap) - gap;

  const total = data.contributions?.total ?? SAMPLE.contributions.total;
  const current = data.streak?.current ?? SAMPLE.streak.current;
  const longest = data.streak?.longest ?? SAMPLE.streak.longest;
  const lStart = data.streak?.longestStart ?? SAMPLE.streak.longestStart;
  const lEnd = data.streak?.longestEnd ?? SAMPLE.streak.longestEnd;

  // longest streak dates set
  const streakSet = new Set();
  if (lStart && lEnd) {
    const a = new Date(lStart+'T00:00:00Z');
    const b = new Date(lEnd+'T00:00:00Z');
    for (let d = new Date(a); d <= b; d.setUTCDate(d.getUTCDate()+1)) streakSet.add(d.toISOString().slice(0,10));
  }

  let g = cardFrame(w,h,theme);
  g += `<text class="fade" ${animStyle(0.1,12)} x="50" y="52" font-size="18" fill="${theme.muted}" letter-spacing="3">CONTRIBUTION STREAK</text>`;
  if (isSample) g += `<text x="${w-50}" y="52" font-size="12" fill="${theme.muted}" text-anchor="end" opacity="0.8">Sample data</text>`;

  // months labels (simplified)
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  for (let m=0;m<12;m++) {
    const x = gridX + Math.round((m/12)*gridW);
    g += `<text x="${x}" y="${gridY-18}" font-size="12" fill="${theme.muted}">${months[m]}</text>`;
  }

  weeks.forEach((week, wi) => {
    const days = week.contributionDays || [];
    for (let di=0; di<7; di++) {
      const day = days[di] || { contributionCount: 0, date: '' };
      const x = gridX + wi*(cell+gap);
      const y = gridY + di*(cell+gap);
      const count = day.contributionCount || 0;
      let level = count === 0 ? 0 : count < 3 ? 1 : count < 6 ? 2 : count < 10 ? 3 : 4;
      const inStreak = day.date && streakSet.has(day.date);
      const fill = theme.shades[level];
      const delay = 0.15 + (wi*0.008) + di*0.01;
      g += `<rect class="sq" ${animStyle(delay,12)} x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${fill}"><title>${esc(day.date)}: ${count} contributions</title></rect>`;
      if (inStreak) {
        // highlight square lighting up day by day
        const order = [...streakSet].sort().indexOf(day.date);
        const sdelay = 0.6 + order*0.03;
        g += `<rect class="sq" ${animStyle(sdelay,12)} x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="none" stroke="${theme.accent}" stroke-width="2.5"/>`;
      }
    }
  });

  // legend
  g += `<g transform="translate(${gridX},${gridY+gridH+40})">`;
  ['Less','','','','','More'].forEach((lab,i)=>{
    if (i===0 || i===5) g += `<text x="${i*24}" y="10" font-size="12" fill="${theme.muted}">${lab}</text>`;
    if (i<5) g += `<rect x="${i*24}" y="0" width="16" height="16" rx="3" fill="${theme.shades[i]}"/>`;
  });
  g += `</g>`;

  // side stats
  const sx = gridX + gridW + 70;
  const stats = [
    ['TOTAL CONTRIBUTIONS', total],
    ['CURRENT STREAK', current],
    ['LONGEST STREAK', longest],
  ];
  stats.forEach((s,i)=>{
    const y = 120 + i*95;
    const delay = 0.4 + i*0.2;
    g += `<g class="fade" ${animStyle(delay,12)}>
      <rect x="${sx}" y="${y-38}" width="300" height="80" rx="12" fill="${theme.name==='light'?'#F6EAE6':'#1B0D0E'}" stroke="${theme.border}"/>
      <text x="${sx+18}" y="${y-8}" font-size="13" fill="${theme.muted}" letter-spacing="2">${s[0]}</text>
      <text x="${sx+18}" y="${y+28}" font-size="34" fill="${theme.text}" font-weight="700">${s[1]}</text>
    </g>`;
  });
  g += `<g class="fade" ${animStyle(1.0,12)}>
    <text x="${sx}" y="410" font-size="13" fill="${theme.muted}">Longest: ${esc(lStart)} → ${esc(lEnd)}</text>
  </g>`;

  return svgShell({w,h,theme,body:g, chars:'CONTRIBUTION STREAKTOTAL CONTRIBUTIONSCURRENT STREAKLONGEST STREAKLessMore' + (lStart||'')+(lEnd||'')});
}

async function renderProjectsHeading(theme) {
  const w = 1280, h = 120;
  let g = cardFrame(w,h,theme);
  g += `<g class="fade" ${animStyle(0.1,12)}>
    <text x="50" y="60" font-size="22" fill="${theme.text}" letter-spacing="3">PROJECTS</text>
    <text x="${w-50}" y="60" font-size="14" fill="${theme.muted}" text-anchor="end">${config.projects.length} repositories</text>
  </g>`;
  // accent squares
  for (let i=0;i<8;i++) {
    g += `<rect class="sq" ${animStyle(0.15+i*0.06,12)} x="${w-50-8*20+i*20}" y="76" width="12" height="12" rx="3" fill="${theme.shades[3]}"/>`;
  }
  return svgShell({w,h,theme,body:g, chars:'PROJECTS' + String(config.projects.length) + 'repositories'});
}

async function renderProject(project, theme) {
  const w = 630, h = 260;
  const lang = project.language || 'Code';
  const dot = (() => {
    const n = lang.toLowerCase();
    if (n.includes('type')) return '#3178c6';
    if (n.includes('java') || n.includes('script')) return '#f1e05a';
    if (n.includes('python')) return '#3572A5';
    if (n.includes('solidity')) return '#AA6746';
    if (n.includes('rust')) return '#dea584';
    return theme.accent;
  })();

  let g = cardFrame(w,h,theme);
  g += `<g class="fade" ${animStyle(0.15,12)}>
    <text x="40" y="62" font-size="24" fill="${theme.text}" font-weight="700">${esc(project.name)}</text>
  </g>`;
  // repo icon accent
  g += `<g class="sq" ${animStyle(0.25,12)}>
    <rect x="${w-70}" y="38" width="30" height="30" rx="6" fill="${theme.shades[2]}"/>
    <circle cx="${w-55}" cy="53" r="6" fill="${theme.accent}"/>
  </g>`;

  // description wrapped
  const words = String(project.description || '').split(/\s+/);
  let lines = [], line = '';
  const maxChars = 58;
  for (const word of words) {
    if ((line + ' ' + word).trim().length > maxChars) { lines.push(line.trim()); line = word; }
    else line += ' ' + word;
  }
  if (line.trim()) lines.push(line.trim());
  lines = lines.slice(0,3);
  g += `<g class="fade" ${animStyle(0.3,12)}>`;
  lines.forEach((ln,i)=>{
    g += `<text x="40" y="${100+i*26}" font-size="15" fill="${theme.muted}">${esc(ln)}</text>`;
  });
  g += `</g>`;

  // language dot
  g += `<g class="fade" ${animStyle(0.45,12)}>
    <circle cx="46" cy="${h-58}" r="7" fill="${dot}"/>
    <text x="64" y="${h-52}" font-size="14" fill="${theme.text}">${esc(lang)}</text>
  </g>`;

  // tags
  let tx = 40;
  const ty = h-36;
  (project.tags || []).forEach((tag,i)=>{
    const label = esc(tag);
    const tw = Math.max(56, label.length*9 + 20);
    g += `<g class="fade" ${animStyle(0.55+i*0.12,12)}>
      <rect x="${tx}" y="${ty-18}" width="${tw}" height="26" rx="13" fill="${theme.shades[1]}" stroke="${theme.border}"/>
      <text x="${tx+tw/2}" y="${ty}" font-size="12" fill="${theme.muted}" text-anchor="middle">${label}</text>
    </g>`;
    tx += tw + 10;
  });

  return svgShell({w,h,theme,body:g, chars: project.name + project.description + project.language + (project.tags||[]).join('')});
}

async function renderLinkButton(label, href, iconName, theme) {
  const w = 295, h = 130;
  const icon = iconSvgPath(iconName);
  let g = cardFrame(w,h,theme);
  g += `<g class="sq" ${animStyle(0.15,12)}>
    <rect x="20" y="20" width="${w-40}" height="${h-40}" rx="16" fill="${theme.name==='light'?'#F6EAE6':'#1B0D0E'}" stroke="${theme.border}"/>
  </g>`;
  if (icon) {
    g += `<g class="sq" ${animStyle(0.3,12)} transform="translate(40,45) scale(1.25)"><path d="${icon.path}" fill="${theme.text}"/></g>`;
  } else {
    g += `<g class="sq" ${animStyle(0.3,12)} transform="translate(40,45)" stroke="${theme.text}" stroke-width="2" fill="none">
      <rect x="2" y="5" width="34" height="24" rx="4"/><path d="M2 7l17 13L36 7"/>
    </g>`;
  }
  g += `<g class="fade" ${animStyle(0.4,12)}>
    <text x="${w-30}" y="62" font-size="18" fill="${theme.text}" text-anchor="end">${esc(label)}</text>
    <text x="${w-30}" y="88" font-size="12" fill="${theme.muted}" text-anchor="end">${esc(href.replace(/^https?:\/\//,'').slice(0,26))}</text>
  </g>`;
  return svgShell({w,h,theme,body:g, chars: label + href + 'https://'});
}

async function renderFooter(theme) {
  const w = 1280, h = 150;
  let g = cardFrame(w,h,theme);
  g += `<g class="fade" ${animStyle(0.1,12)}>
    <text x="50" y="48" font-size="18" fill="${theme.muted}">$</text>
    <text x="74" y="48" font-size="22" fill="${theme.text}">git push origin main</text>
  </g>`;
  // bar of squares filling up
  const n = 48, bw = 20, bgap = 4;
  const bx = 50, by = 72;
  for (let i=0;i<n;i++) {
    const fill = i < Math.floor(n*0.7) ? theme.shades[3] : theme.shades[0];
    g += `<rect class="sq" ${animStyle(0.2+i*0.02,12)} x="${bx+i*(bw+bgap)}" y="${by}" width="${bw}" height="20" rx="4" fill="${fill}"/>`;
  }
  g += `<g class="fade" ${animStyle(1.1,12)}>
    <text x="${w-50}" y="${by+16}" font-size="16" fill="${theme.accent}" text-anchor="end">Everything up-to-date</text>
  </g>`;
  return svgShell({w,h,theme,body:g, chars:'$ git push origin mainEverything up-to-date'});
}

function cardMarkup(name, alt, href) {
  const light = `profile/cards/${name}-light.svg`;
  const dark = `profile/cards/${name}-dark.svg`;
  const pic = `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="${dark}">
  <source media="(prefers-color-scheme: light)" srcset="${light}">
  <img src="${light}" alt="${esc(alt)}" width="100%" style="display:block;width:100%;">
</picture>`;
  return href ? `<a href="${esc(href)}">${pic}</a>` : pic;
}

function imgTag(name, alt, width) {
  const light = `profile/cards/${name}-light.svg`;
  const dark = `profile/cards/${name}-dark.svg`;
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="${dark}">
  <source media="(prefers-color-scheme: light)" srcset="${light}">
  <img src="${light}" alt="${esc(alt)}" width="${width}%" style="display:block;width:${width}%;">
</picture>`;
}

async function writeReadme() {
  const root = process.cwd();
  const parts = [];
  parts.push(`<!-- Generated by profile/render.mjs. Edit profile/config.json only. -->`);
  parts.push(cardMarkup('header', `${config.name} — ${config.role}. Location: ${config.location}.`));
  parts.push(cardMarkup('about', `About ${config.username} as a git log of commit messages.`));
  parts.push(cardMarkup('stack', `Technology stack: ${(config.stack||[]).join(', ')}.`));
  parts.push(`<div style="display:flex;gap:2%;align-items:flex-start;">`);
  parts.push(`<div style="flex:1 1 49%;min-width:0;">${imgTag('stats', 'GitHub stats shown as towers of blocks.', 100)}</div>`);
  parts.push(`<div style="flex:1 1 49%;min-width:0;">${imgTag('languages', 'Top languages shown as a 10 by 10 percent grid.', 100)}</div>`);
  parts.push(`</div>`);
  parts.push(cardMarkup('streak', 'Full year contribution graph with highlighted longest streak.'));
  parts.push(cardMarkup('projects-heading', 'Projects section heading.'));
  parts.push(`<div style="display:flex;flex-wrap:wrap;gap:2%;align-items:flex-start;">`);
  (config.projects||[]).forEach((p,i)=>{
    parts.push(`<div style="flex:1 1 49%;min-width:0;">${cardMarkup('project-'+i, `${p.name}: ${p.description}`, p.link)}</div>`);
  });
  parts.push(`</div>`);
  parts.push(`<div style="display:flex;flex-wrap:wrap;gap:2%;align-items:flex-start;">`);
  const linkDefs = [
    ['Instagram', config.links.instagram, 'Instagram', 'siInstagram'],
    ['GitHub', config.links.github, 'GitHub', 'siGithub'],
    ['LinkedIn', config.links.linkedin, 'LinkedIn', 'siLinkedin'],
    ['Email', config.links.email, 'Gmail', 'siGmail'],
  ];
  linkDefs.forEach(([label,href,iconName,raw])=>{
    if (!href) return;
    const name = 'link-' + label.toLowerCase();
    parts.push(`<div style="flex:0 0 23%;min-width:0;">${cardMarkup(name, `${label} link button.`, href)}</div>`);
  });
  parts.push(`</div>`);
  parts.push(cardMarkup('footer', 'Git push complete: Everything up-to-date.'));
  await fs.writeFile(path.join(root,'README.md'), parts.join('\n\n') + '\n');
}

async function main() {
  const outDir = path.join(root, 'profile/cards');
  await fs.mkdir(outDir, { recursive: true });
  for (const themeName of ['light','dark']) {
    const theme = THEMES[themeName];
    const files = {};
    files['header'] = await renderHeader(theme);
    files['about'] = await renderAbout(theme);
    files['stack'] = await renderStack(theme);
    files['stats'] = await renderStats(theme);
    files['languages'] = await renderLanguages(theme);
    files['streak'] = await renderStreak(theme);
    files['projects-heading'] = await renderProjectsHeading(theme);
    files['footer'] = await renderFooter(theme);
    (config.projects||[]).forEach((p,i)=>{ /* async below */ });
    for (let i=0;i<(config.projects||[]).length;i++) files['project-'+i] = await renderProject(config.projects[i], theme);
    const linkDefs = [
      ['Instagram', config.links.instagram, 'Instagram'],
      ['GitHub', config.links.github, 'GitHub'],
      ['LinkedIn', config.links.linkedin, 'LinkedIn'],
      ['Email', config.links.email, 'Gmail'],
    ];
    for (const [label,href,iconName] of linkDefs) {
      if (!href) continue;
      files['link-'+label.toLowerCase()] = await renderLinkButton(label, href, iconName, theme);
    }
    for (const [name, svg] of Object.entries(files)) {
      await fs.writeFile(path.join(outDir, `${name}-${themeName}.svg`), svg);
    }
  }
  await writeReadme();
  console.log(`Rendered ${Object.keys(THEMES).length ? '' : ''}cards to profile/cards and README.md`);
}

main().catch(err => { console.error(err); process.exit(1); });
