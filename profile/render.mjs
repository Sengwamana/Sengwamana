import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(await fs.readFile(path.join(root, 'profile/config.json'), 'utf8'));

let github = null;
try {
  github = JSON.parse(await fs.readFile(path.join(root, 'profile/data/github.json'), 'utf8'));
} catch {
  github = null;
}

const DURATION = 12;
const FULL = 1280;
const HALF = 630;
const LINK_W = 294;
const PROJECTS = (config.projects || []).slice(0, 4);

function getLinks() {
  return [
    ['instagram', 'Instagram', 'Instagram'],
    ['github', 'GitHub', 'GitHub'],
    ['linkedin', 'LinkedIn', 'LinkedIn'],
    ['email', 'Email', 'Email']
  ]
    .map(([key, label, iconName]) => ({ key, label, iconName, href: config.links?.[key] }))
    .filter((link) => link.href);
}

// Tokens follow the Ice Tech Rwanda website: cool paper surfaces, navy ink,
// an indigo square ramp, and gold as the single highlight.
const THEMES = {
  light: {
    name: 'light',
    bg: '#F6F6F8',
    border: '#E3E6ED',
    text: '#14152F',
    muted: '#5F6B7A',
    accent: '#8A5800',
    accentFill: '#F7A400',
    shades: ['#E5E8F0', '#CBD1DF', '#8E97E0', '#3D44B8', '#191D88'],
    photo: [
      '#EEF2FB',
      '#CBD1DF',
      '#A8B1FF',
      '#7E88E8',
      '#4E59D0',
      '#2E36B0',
      '#191D88',
      '#14152F'
    ],
    languages: [
      '#191D88',
      '#2329A0',
      '#2E36B0',
      '#3D44B8',
      '#4E59D0',
      '#646FE0',
      '#7E88E8',
      '#9AA3F2',
      '#B9C0FA',
      '#D5DAF7'
    ]
  },
  dark: {
    name: 'dark',
    bg: '#080A13',
    border: '#252A3D',
    text: '#F1F0EA',
    muted: '#8F97AD',
    accent: '#F5B84E',
    accentFill: '#F7A400',
    shades: ['#141A33', '#1B2035', '#2E376E', '#5A66D6', '#A8B1FF'],
    languages: [
      '#A8B1FF',
      '#919CFF',
      '#7B87F4',
      '#6773E5',
      '#5560D0',
      '#444FB8',
      '#35409E',
      '#293384',
      '#20296A',
      '#1A2254'
    ]
  }
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const PIX = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10011', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '11100', '10010', '10001', '10001', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10010', '10001', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '00110', '00110'],
  _: ['00000', '00000', '00000', '00000', '00000', '00000', '11111']
};

const ICON_ALIASES = {
  TypeScript: 'siTypescript',
  JavaScript: 'siJavascript',
  React: 'siReact',
  'React Native': 'siReact',
  'Next.js': 'siNextdotjs',
  'Node.js': 'siNodedotjs',
  Express: 'siExpress',
  MongoDB: 'siMongodb',
  Python: 'siPython',
  Solidity: 'siSolidity',
  Rust: 'siRust',
  'Tailwind CSS': 'siTailwindcss',
  Git: 'siGit',
  Linux: 'siLinux',
  Docker: 'siDocker',
  Hardhat: 'siHardhat',
  GitHub: 'siGithub',
  Instagram: 'siInstagram',
  LinkedIn: 'siLinkedin',
  Gmail: 'siGmail',
  Email: 'siGmail'
};

const LANGUAGE_DOTS = {
  TypeScript: '#3178C6',
  JavaScript: '#F1E05A',
  Python: '#3572A5',
  Solidity: '#AA6746',
  Rust: '#DEA584',
  HTML: '#E34C26',
  CSS: '#563D7C',
  Go: '#00ADD8',
  Java: '#B07219',
  'C++': '#F34B7D',
  'C#': '#178600',
  PHP: '#4F5D95',
  Ruby: '#701516',
  Swift: '#F05138',
  Kotlin: '#A97BFF',
  Shell: '#89E051',
  Vue: '#41B883',
  Dart: '#00B4AB',
  Svelte: '#FF3E00',
  MDX: '#FCB32C'
};

function esc(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function formatNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '0';
  return Math.round(number).toLocaleString('en-US');
}

function hashText(text) {
  return createHash('sha1').update(text).digest('hex').slice(0, 7);
}

function truncate(text, max) {
  const value = String(text ?? '');
  if (value.length <= max) return value;
  return `${value.slice(0, Math.max(0, max - 3)).trimEnd()}...`;
}

function wrapLines(text, maxChars, maxLines = 2) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length <= maxChars) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);

  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = truncate(`${kept[maxLines - 1]} ${lines.slice(maxLines).join(' ')}`, maxChars);
    return kept;
  }
  return lines.map((entry) => truncate(entry, maxChars));
}

function utcDay(date) {
  return date.toISOString().slice(0, 10);
}

function parseDay(iso) {
  return new Date(`${iso}T00:00:00Z`);
}

function formatDay(iso) {
  if (!iso) return 'n/a';
  const [year, month, day] = String(iso).split('-').map(Number);
  if (!year || !month || !day) return String(iso);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

function formatRange(start, end) {
  if (!start || !end) return 'No contributions yet';
  return `${formatDay(start)} - ${formatDay(end)}`;
}

function computeStreaks(days) {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const todayISO = utcDay(today);
  const yesterday = new Date(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const yesterdayISO = utcDay(yesterday);

  const countByDate = new Map((days || []).map((day) => [day.date, day.contributionCount || 0]));

  let longest = 0;
  let longestStart = null;
  let longestEnd = null;
  let run = 0;
  let runStart = null;

  for (const day of days || []) {
    if ((day.contributionCount || 0) > 0) {
      if (run === 0) runStart = day.date;
      run += 1;
      if (run > longest) {
        longest = run;
        longestStart = runStart;
        longestEnd = day.date;
      }
    } else {
      run = 0;
      runStart = null;
    }
  }

  let current = 0;
  let currentStart = null;
  let currentEnd = null;
  let cursor = null;

  if ((countByDate.get(todayISO) || 0) > 0) {
    cursor = parseDay(todayISO);
    currentEnd = todayISO;
  } else if ((countByDate.get(yesterdayISO) || 0) > 0) {
    cursor = parseDay(yesterdayISO);
    currentEnd = yesterdayISO;
  }

  while (cursor) {
    const iso = utcDay(cursor);
    if ((countByDate.get(iso) || 0) > 0) {
      current += 1;
      currentStart = iso;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    } else {
      break;
    }
  }

  return { current, currentStart, currentEnd, longest, longestStart, longestEnd };
}

function buildSampleData() {
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  const days = [];

  for (let age = 370; age >= 0; age -= 1) {
    const date = new Date(end);
    date.setUTCDate(end.getUTCDate() - age);
    let count;
    if (age >= 100 && age <= 120) {
      count = 2 + (age % 4);
    } else if (age % 11 === 5 || age % 17 === 0) {
      count = 0;
    } else {
      count = 1 + ((date.getUTCDate() * 3 + age * 7) % 4);
    }
    days.push({ date: utcDay(date), contributionCount: count });
  }

  const firstDow = parseDay(days[0].date).getUTCDay();
  const weeks = [];
  let week = [];
  for (let index = 0; index < firstDow; index += 1) {
    week.push({ date: '', contributionCount: 0 });
  }
  for (const day of days) {
    week.push(day);
    if (week.length === 7) {
      weeks.push({ contributionDays: week });
      week = [];
    }
  }
  if (week.length) {
    while (week.length < 7) {
      week.push({ date: '', contributionCount: 0 });
    }
    weeks.push({ contributionDays: week });
  }

  const total = days.reduce((sum, day) => sum + day.contributionCount, 0);
  return {
    user: {
      login: config.username,
      name: config.name,
      publicRepos: 215,
      stars: 232
    },
    contributions: {
      total,
      commits: 860,
      pullRequests: 120,
      issues: 34,
      weeks
    },
    streak: computeStreaks(days),
    languages: [
      { name: 'TypeScript', percent: 40 },
      { name: 'JavaScript', percent: 25 },
      { name: 'Python', percent: 12 },
      { name: 'Solidity', percent: 8 },
      { name: 'HTML', percent: 7 },
      { name: 'CSS', percent: 5 },
      { name: 'Rust', percent: 3 }
    ]
  };
}

const SAMPLE = buildSampleData();
const isSample = !github;

function pixelText(text) {
  const rows = Array.from({ length: 7 }, () => []);
  for (const char of String(text).toUpperCase()) {
    const glyph = PIX[char] || PIX[' '];
    for (let row = 0; row < 7; row += 1) {
      rows[row].push(...glyph[row].split('').map(Number), 0);
    }
  }
  for (const row of rows) row.pop();
  return rows;
}

function createRng(seedText) {
  let state = createHash('sha1').update(seedText).digest().readUInt32LE(0) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function animStyle(delay) {
  return `style="--d:${Math.max(0, delay).toFixed(3)}s"`;
}

function findIcon(name) {
  const alias = ICON_ALIASES[name];
  if (alias && simpleIcons[alias]) return simpleIcons[alias];

  const slug = String(name).toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const [key, icon] of Object.entries(simpleIcons)) {
    if (!key.startsWith('si') || !icon) continue;
    if (icon.slug === slug || icon.title?.toLowerCase() === String(name).toLowerCase()) return icon;
  }
  return null;
}

function logoMarkup(icon, x, y, size, fill, fallback = 'terminal') {
  const scale = size / 24;
  if (icon) {
    return `<g transform="translate(${x},${y}) scale(${scale})"><path d="${icon.path}" fill="${fill}"/></g>`;
  }
  const inner =
    fallback === 'mail'
      ? '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M4 7l8 6 8-6"/>'
      : '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 9l3 3-3 3M13 15h4"/>';
  return `<g transform="translate(${x},${y}) scale(${scale})" fill="none" stroke="${fill}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
}

function decodeEntities(text) {
  return String(text)
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

function visibleText(markup) {
  return decodeEntities(String(markup).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

const fontFilePath = path.join(
  root,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'
);
const fontSourcePromise = fs.readFile(fontFilePath);
const fontCache = new Map();

async function fontDataUri(chars) {
  const unique = [...new Set([...chars])].sort().join('') || ' ';
  if (fontCache.has(unique)) return fontCache.get(unique);
  const source = await fontSourcePromise;
  const subset = await subsetFont(source, unique, { targetFormat: 'woff2' });
  const uri = `data:font/woff2;base64,${Buffer.from(subset).toString('base64')}`;
  fontCache.set(unique, uri);
  return uri;
}

function commonCss(fontUri) {
  return `
@font-face{font-family:'JBM';src:url('${fontUri}') format('woff2');font-weight:400;font-style:normal;font-display:block}
text{font-family:'JBM',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-weight:400}
.sq,.flip,.drop,.fade,.draw,.sweep{animation-duration:${DURATION}s;animation-timing-function:linear;animation-iteration-count:infinite;animation-fill-mode:both;animation-delay:var(--d,0s)}
.sq{transform-box:fill-box;transform-origin:center;animation-name:pop}
.flip{transform-box:fill-box;transform-origin:center;animation-name:flip}
.drop{transform-box:fill-box;transform-origin:center;animation-name:drop}
.fade{animation-name:fade}
.draw{stroke-dasharray:var(--len);animation-name:draw}
.sweep{opacity:0;animation-name:sweep}
.graph{animation:graphDim 12s linear infinite both;animation-delay:var(--d,0s)}
.graph-soft{animation-name:graphDimSoft}
@keyframes graphDim{0%,12%{opacity:1}20%{opacity:.3}86%{opacity:.3}91%,100%{opacity:0}}
@keyframes graphDimSoft{0%,12%{opacity:1}20%{opacity:.45}86%{opacity:.45}91%,100%{opacity:0}}
@keyframes pop{0%{opacity:0;transform:scale(.25)}5%{opacity:1;transform:scale(1.06)}7%{opacity:1;transform:scale(1)}86%{opacity:1;transform:scale(1)}91%{opacity:0;transform:scale(.3)}100%{opacity:0;transform:scale(.3)}}
@keyframes flip{0%{opacity:0;transform:perspective(420px) rotateY(-90deg)}5%{opacity:1;transform:perspective(420px) rotateY(8deg)}7%{opacity:1;transform:perspective(420px) rotateY(0)}86%{opacity:1;transform:perspective(420px) rotateY(0)}91%{opacity:0;transform:perspective(420px) rotateY(90deg)}100%{opacity:0;transform:perspective(420px) rotateY(90deg)}}
@keyframes drop{0%{opacity:0;transform:translateY(-34px) scaleY(.55)}5%{opacity:1;transform:translateY(4px) scaleY(1)}7%{opacity:1;transform:translateY(0) scaleY(1)}86%{opacity:1;transform:translateY(0) scaleY(1)}91%{opacity:0;transform:translateY(-18px) scaleY(.7)}100%{opacity:0;transform:translateY(-18px) scaleY(.7)}}
@keyframes fade{0%{opacity:0;transform:translateY(6px)}5%{opacity:1;transform:translateY(0)}86%{opacity:1;transform:translateY(0)}91%{opacity:0;transform:translateY(6px)}100%{opacity:0;transform:translateY(6px)}}
@keyframes draw{0%{stroke-dashoffset:var(--len);opacity:0}5%{opacity:1}10%{stroke-dashoffset:0;opacity:1}86%{stroke-dashoffset:0;opacity:1}91%{stroke-dashoffset:0;opacity:0}100%{stroke-dashoffset:var(--len);opacity:0}}
@keyframes sweep{0%,8%{opacity:0;transform:translateX(0)}11%{opacity:1}24%{opacity:1;transform:translateX(var(--sw))}25%,100%{opacity:0;transform:translateX(var(--sw))}}
@media (prefers-reduced-motion:reduce){.sq,.flip,.drop,.fade,.draw,.sweep,.graph{animation:none!important}.sq,.flip,.drop,.fade{opacity:1!important;transform:none!important}.draw{opacity:1!important;stroke-dashoffset:0!important}.sweep{opacity:0!important}.graph{opacity:.3!important}.graph-soft{opacity:.45!important}}
`;
}

async function svgShell({ w, h, theme, body, extraCss = '' }) {
  const fontUri = await fontDataUri(visibleText(body) || ' ');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">
<defs><style>${commonCss(fontUri)}${extraCss}</style></defs>
<rect x="0" y="0" width="${w}" height="${h}" rx="18" fill="${theme.bg}"/>
<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="17.5" fill="none" stroke="${theme.border}"/>
${body}
</svg>
`;
}

function cardFrame(w, h, theme) {
  const id = `bgGrid-${theme.name}`;
  return `<defs><pattern id="${id}" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M 20 0 L 0 0 0 20" fill="none" stroke="${theme.border}" stroke-opacity="0.22" stroke-width="1"/></pattern></defs>
<rect x="1" y="1" width="${Math.max(0, w - 2)}" height="${Math.max(0, h - 2)}" rx="17" fill="url(#${id})"/>`;
}

async function renderHeader(theme) {
  const w = FULL;
  const h = 420;
  const name = (String(config.name || config.username || 'ME').trim().toUpperCase() || 'ME').slice(0, 8);
  const photoPath = path.resolve(root, config.photo || 'profile/avatar.png');
  const crop = { x: 0.2, y: 0, size: 0.6, ...(config.photoCrop || {}) };

  const photoMeta = await sharp(photoPath).metadata();
  const sourceW = photoMeta.width || 1;
  const sourceH = photoMeta.height || 1;
  const side = Math.max(1, Math.round(Math.min(sourceW, sourceH) * clamp(Number(crop.size) || 0.6, 0.1, 1)));
  const left = clamp(Math.round(sourceW * (Number(crop.x) || 0)), 0, sourceW - side);
  const top = clamp(Math.round(sourceH * (Number(crop.y) || 0)), 0, sourceH - side);

  const { data: pixelData } = await sharp(photoPath)
    .extract({ left, top, width: side, height: side })
    .resize(40, 40, { fit: 'fill' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const pixels = Array.from(pixelData);

  const bgSamples = [];
  for (let y = 0; y < 3; y += 1) {
    for (let x = 0; x < 3; x += 1) {
      bgSamples.push(pixels[y * 40 + x], pixels[y * 40 + (39 - x)]);
    }
  }
  const bgAverage = bgSamples.reduce((sum, value) => sum + value, 0) / bgSamples.length;
  const bgThreshold = clamp(bgAverage - 14, 0, 255);
  const foreground = pixels.filter((value) => value < bgThreshold).sort((a, b) => a - b);
  const darkPoint = foreground.length ? foreground[Math.floor(foreground.length * 0.03)] : 35;
  const lightPoint = foreground.length ? foreground[Math.floor(foreground.length * 0.95)] : 215;
  const span = Math.max(1, lightPoint - darkPoint);

  function photoLevel(value) {
    if (value >= bgThreshold) return 0;
    const strength = clamp((lightPoint - value) / span, 0, 0.9999);
    return 1 + Math.floor(strength * 7);
  }

  const photoCell = 8;
  const photoGap = 2;
  const photoPitch = photoCell + photoGap;
  const photoW = 40 * photoPitch - photoGap;
  const photoX = 56;
  const photoY = Math.round((h - photoW) / 2);
  // Keep the portrait in the light palette on both cards so the face stays clear on the dark card.
  const photoShades = THEMES.light.photo;

  let photo = `<g transform="translate(${photoX},${photoY})">`;
  for (let y = 0; y < 40; y += 1) {
    for (let x = 0; x < 40; x += 1) {
      const level = photoLevel(pixels[y * 40 + x] ?? 255);
      const wave = ((x + y) / 78) * 0.7 + ((x * 0.37 + y * 0.61) % 1) * 0.14;
      const delay = 0.06 + wave;
      photo += `<rect class="sq" ${animStyle(delay)} x="${x * photoPitch}" y="${y * photoPitch}" width="${photoCell}" height="${photoCell}" rx="2" fill="${photoShades[level]}"/>`;
    }
  }
  photo += '</g>';

  const nameRows = pixelText(name);
  const cols = nameRows[0].length;
  const graphRows = 7;
  const nameCell = 12;
  const nameGap = 4;
  const namePitch = nameCell + nameGap;
  const nameW = cols * namePitch - nameGap;
  const nameH = graphRows * namePitch - nameGap;
  const nameX = 560;
  const nameY = 106;

  const graphX = nameX - 32;
  const graphW = nameW + 64;
  const graphCols = Math.max(cols, Math.ceil((graphW + nameGap) / namePitch));
  const rng = createRng(`${config.username || 'profile'}|${name}|graph`);
  let graph = `<g class="graph" style="--d:0.05s" transform="translate(${graphX},${nameY})">`;
  for (let y = 0; y < graphRows; y += 1) {
    for (let x = 0; x < graphCols; x += 1) {
      const r = rng();
      const level = r < 0.34 ? 0 : r < 0.56 ? 1 : r < 0.74 ? 2 : r < 0.88 ? 3 : 4;
      const delay = 0.06 + (x / Math.max(1, graphCols - 1)) * 0.46 + y * 0.012;
      graph += `<rect class="sq" ${animStyle(delay)} x="${x * namePitch}" y="${y * namePitch}" width="${nameCell}" height="${nameCell}" rx="3" fill="${theme.shades[level]}" fill-opacity="0.85"/>`;
    }
  }
  graph += '</g>';

  let nameForeground = `<g transform="translate(${nameX},${nameY})">`;
  for (let y = 0; y < graphRows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (nameRows[y][x] !== 1) continue;
      const delay = 0.6 + (x / Math.max(1, cols - 1)) * 0.56;
      nameForeground += `<rect class="sq" ${animStyle(delay)} x="${x * namePitch}" y="${y * namePitch}" width="${nameCell}" height="${nameCell}" rx="3" fill="${theme.accentFill}"/>`;
    }
  }
  nameForeground += '</g>';

  const beamId = `beam-${theme.name}`;
  const clipId = `nameClip-${theme.name}`;
  const sweep = `<defs>
<linearGradient id="${beamId}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="0.38" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="0.5" stop-color="#FFFFFF" stop-opacity="${theme.name === 'light' ? '0.65' : '0.5'}"/><stop offset="0.62" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
<clipPath id="${clipId}"><rect x="${nameX}" y="${nameY}" width="${nameW}" height="${nameH}" rx="3"/></clipPath>
</defs>
<g clip-path="url(#${clipId})"><g class="sweep" style="--d:1.15s;--sw:${nameW + 320}px"><rect x="${nameX - 160}" y="${nameY}" width="160" height="${nameH}" fill="url(#${beamId})"/></g></g>`;

  const rawRole = String(config.role || '').trim();
  let roleFont = 26;
  let roleLines = [rawRole];
  if (rawRole.length > 42) {
    roleFont = 25;
    roleLines = wrapLines(rawRole, 42, 2);
  }
  const textX = 560;
  const gridBottom = nameY + nameH;
  const roleStart = gridBottom + 50;
  const roleSvg = roleLines
    .map((line, index) => `<text x="${textX}" y="${roleStart + index * 31}" font-size="${roleFont}" fill="${theme.text}">${esc(line)}</text>`)
    .join('');
  const locationY = roleStart + (roleLines.length - 1) * 31 + 42;
  const meta = `<g class="fade" ${animStyle(1.15)}>${roleSvg}<text x="${textX}" y="${locationY}" font-size="18" fill="${theme.muted}">${esc(config.location || '')}</text></g>`;
  const label = `<text class="fade" ${animStyle(0.1)} x="${textX}" y="${nameY - 30}" font-size="14" fill="${theme.muted}" letter-spacing="3">GITHUB PROFILE</text>`;

  const body = `${cardFrame(w, h, theme)}
${photo}
${graph}
${sweep}
${nameForeground}
${label}
${meta}`;

  return {
    svg: await svgShell({ w, h, theme, body }),
    alt: `${name}: ${rawRole}. Location: ${config.location}. A square portrait beside the name drawn on a contribution-style grid.`
  };
}

async function renderAbout(theme) {
  const w = FULL;
  const items = (config.about || []).slice(0, 6);
  const lineH = 54;
  const firstY = 106;
  const x0 = 66;
  const h = 176 + Math.max(0, items.length - 1) * lineH;
  const lineBottom = firstY + Math.max(0, items.length - 1) * lineH;

  let g = cardFrame(w, h, theme);
  g += `<text class="fade" ${animStyle(0.08)} x="${x0}" y="52" font-size="18" fill="${theme.muted}" letter-spacing="3">ABOUT / GIT LOG</text>`;

  if (items.length > 1) {
    g += `<line class="draw" x1="${x0}" y1="${firstY}" x2="${x0}" y2="${lineBottom}" stroke="${theme.shades[2]}" stroke-width="2.5" stroke-linecap="round" style="--len:${lineBottom - firstY};--d:0.3s"/>`;
  }

  items.forEach((item, index) => {
    const y = firstY + index * lineH;
    const isHead = index === 0;
    const delay = 0.42 + index * 0.4;
    const hash = hashText(`${item.message}|${item.date}`);
    const rawMessage = String(item.message || '').trim();
    const maxMessage = isHead ? 62 : 80;
    const message = truncate(rawMessage, maxMessage);
    const headTag = isHead
      ? `<tspan fill="${theme.muted}"> (</tspan><tspan fill="${theme.accent}">HEAD -&gt; main</tspan><tspan fill="${theme.muted}">)</tspan>`
      : '';

    g += `<g class="sq" ${animStyle(delay)}>
<rect x="${x0 - 7}" y="${y - 7}" width="14" height="14" rx="3" fill="${theme.shades[3]}"/>
<rect x="${x0 - 3}" y="${y - 3}" width="6" height="6" rx="1" fill="${theme.bg}"/>
<rect x="${x0 - 1.5}" y="${y - 1.5}" width="3" height="3" rx="0.5" fill="${theme.shades[3]}"/>
<line x1="${x0 + 9}" y1="${y}" x2="${x0 + 24}" y2="${y}" stroke="${theme.shades[2]}" stroke-width="2" stroke-linecap="round"/>
</g>`;
    g += `<g class="fade" ${animStyle(delay + 0.04)}>
<text x="${x0 + 32}" y="${y + 6}" font-size="19" fill="${theme.muted}">*</text>
<text x="${x0 + 54}" y="${y + 6}" font-size="19" fill="${theme.accent}">${hash}</text>
<text x="${x0 + 144}" y="${y + 6}" font-size="19" fill="${theme.text}">${esc(message)}${headTag}</text>
<text x="${w - 50}" y="${y + 5}" font-size="17" fill="${theme.muted}" text-anchor="end">${esc(item.date)}</text>
</g>`;
  });

  const messages = items.map((item) => item.message).join('; ');
  return {
    svg: await svgShell({ w, h, theme, body: g }),
    alt: `About ${config.name} as a git log, newest first: ${messages}.`
  };
}

async function renderStack(theme) {
  const w = FULL;
  const items = (config.stack || []).slice(0, 16);
  const cols = 8;
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const tile = 128;
  const gap = 16;
  const gridW = cols * tile + (cols - 1) * gap;
  const startX = Math.round((w - gridW) / 2);
  const startY = 96;
  const h = startY + rows * tile + (rows - 1) * gap + 34;

  let g = cardFrame(w, h, theme);
  g += `<text class="fade" ${animStyle(0.08)} x="${startX}" y="56" font-size="18" fill="${theme.muted}" letter-spacing="3">STACK</text>`;

  items.forEach((name, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = startX + col * (tile + gap);
    const y = startY + row * (tile + gap);
    const delay = 0.2 + index * 0.065;
    const icon = findIcon(name);
    const label = truncate(name, 13);

    g += `<g transform="translate(${x},${y})"><g class="flip" ${animStyle(delay)}>
<rect x="0" y="0" width="${tile}" height="${tile}" rx="15" fill="${theme.shades[0]}" fill-opacity="0.55"/>
<rect x="0.5" y="0.5" width="${tile - 1}" height="${tile - 1}" rx="14.5" fill="none" stroke="${theme.border}"/>
<rect x="14" y="14" width="8" height="8" rx="2" fill="${theme.accentFill}" fill-opacity="0.8"/>
${logoMarkup(icon, tile / 2 - 18, 26, 36, theme.text)}
<text x="${tile / 2}" y="101" font-size="14" fill="${theme.text}" text-anchor="middle">${esc(label)}</text>
</g></g>`;
  });

  return {
    svg: await svgShell({ w, h, theme, body: g }),
    alt: `Technology stack: ${items.join(', ')}.`
  };
}

async function renderStats(theme) {
  const w = HALF;
  const h = 420;
  const source = isSample ? SAMPLE : github;
  const stats = [
    { label: 'Commits', value: Number(source.contributions?.commits ?? 0) },
    { label: 'PRs', value: Number(source.contributions?.pullRequests ?? 0) },
    { label: 'Issues', value: Number(source.contributions?.issues ?? 0) },
    { label: 'Stars', value: Number(source.user?.stars ?? 0) },
    { label: 'Repos', value: Number(source.user?.publicRepos ?? 0) }
  ];

  const maxValue = Math.max(...stats.map((entry) => entry.value), 1);
  const maxLog = Math.log10(maxValue + 1);
  const towerW = 78;
  const gap = 24;
  const totalW = stats.length * towerW + (stats.length - 1) * gap;
  const startX = Math.round((w - totalW) / 2);
  const baseY = 322;
  const blockH = 14;
  const blockGap = 4;
  const step = blockH + blockGap;
  const maxBlocks = 10;

  let g = cardFrame(w, h, theme);
  g += `<text class="fade" ${animStyle(0.08)} x="44" y="54" font-size="18" fill="${theme.muted}" letter-spacing="3">STATS</text>`;
  if (isSample) {
    g += `<text class="fade" ${animStyle(0.12)} x="${w - 42}" y="54" font-size="12" fill="${theme.muted}" text-anchor="end">Sample data</text>`;
  }

  stats.forEach((entry, index) => {
    const x = startX + index * (towerW + gap);
    const value = Math.max(0, entry.value);
    const fraction = value > 0 ? Math.log10(value + 1) / maxLog : 0;
    const blocks = value > 0 ? Math.max(1, Math.round(fraction * maxBlocks)) : 0;

    for (let b = 0; b < blocks; b += 1) {
      const y = baseY - blockH - b * step;
      const shadeIndex = 1 + Math.min(3, Math.floor((b * 4) / blocks));
      const delay = 0.22 + index * 0.1 + b * 0.034;
      g += `<rect class="drop" ${animStyle(delay)} x="${x}" y="${y}" width="${towerW}" height="${blockH}" rx="3" fill="${theme.shades[shadeIndex]}"/>`;
    }

    const towerTop = blocks > 0 ? baseY - blockH - (blocks - 1) * step : baseY;
    const number = formatNumber(value);
    const numberSize = number.length > 7 ? 12 : number.length > 5 ? 15 : 20;
    const numberDelay = 0.28 + index * 0.1 + blocks * 0.038;
    g += `<text class="fade" ${animStyle(numberDelay)} x="${x + towerW / 2}" y="${towerTop - 12}" font-size="${numberSize}" fill="${theme.text}" text-anchor="middle" font-weight="700">${number}</text>`;
    g += `<text class="fade" ${animStyle(0.3 + index * 0.08)} x="${x + towerW / 2}" y="${baseY + 32}" font-size="14" fill="${theme.muted}" text-anchor="middle">${entry.label}</text>`;
  });

  g += `<line class="fade" ${animStyle(0.12)} x1="${startX - 10}" y1="${baseY + 4}" x2="${startX + totalW + 10}" y2="${baseY + 4}" stroke="${theme.border}" stroke-width="2"/>`;

  const sampleSuffix = isSample ? ' Sample data.' : '';
  const altLabels = ['commits', 'pull requests', 'issues', 'stars', 'public repositories'];
  const alt = `GitHub stats as block towers on a log scale: ${stats.map((entry, index) => `${formatNumber(entry.value)} ${altLabels[index]}`).join(', ')}.${sampleSuffix}`;
  return { svg: await svgShell({ w, h, theme, body: g }), alt };
}

function allocateGridCells(languages) {
  const total = languages.reduce((sum, language) => sum + Math.max(0, Number(language.percent) || 0), 0) || 1;
  const raw = languages.map((language) => (Math.max(0, Number(language.percent) || 0) / total) * 100);
  const counts = raw.map((value) => (value > 0 ? Math.max(1, Math.floor(value)) : 0));
  let sum = counts.reduce((a, b) => a + b, 0);

  if (sum < 100) {
    const order = raw
      .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
      .sort((a, b) => b.remainder - a.remainder);
    let cursor = 0;
    while (sum < 100 && order.length) {
      counts[order[cursor % order.length].index] += 1;
      sum += 1;
      cursor += 1;
    }
  } else {
    while (sum > 100) {
      let best = -1;
      for (let index = 0; index < counts.length; index += 1) {
        if (counts[index] > 1 && (best === -1 || counts[index] > counts[best])) best = index;
      }
      if (best === -1) break;
      counts[best] -= 1;
      sum -= 1;
    }
  }
  return counts;
}

async function renderLanguages(theme) {
  const w = HALF;
  const h = 420;
  const usesSample = isSample || !Array.isArray(github.languages) || github.languages.length === 0;
  const allLanguages = (usesSample ? SAMPLE.languages : github.languages)
    .filter((language) => language && language.name && Number(language.percent) > 0)
    .slice(0, 10);
  const counts = allocateGridCells(allLanguages);
  const languages = allLanguages.map((language, index) => ({ ...language, cells: counts[index] })).filter((language) => language.cells > 0);

  const cell = 22;
  const cellGap = 5;
  const pitch = cell + cellGap;
  const gridX = 40;
  const gridY = 92;
  const gridW = 10 * pitch - cellGap;
  const legendX = gridX + gridW + 34;

  const cells = [];
  languages.forEach((language, index) => {
    const fill = theme.languages[Math.min(index, theme.languages.length - 1)];
    for (let count = 0; count < language.cells; count += 1) cells.push(fill);
  });

  let g = cardFrame(w, h, theme);
  g += `<text class="fade" ${animStyle(0.08)} x="${gridX}" y="54" font-size="18" fill="${theme.muted}" letter-spacing="3">LANGUAGES</text>`;
  if (usesSample) {
    g += `<text class="fade" ${animStyle(0.12)} x="${w - 40}" y="54" font-size="12" fill="${theme.muted}" text-anchor="end">Sample data</text>`;
  }

  cells.forEach((fill, index) => {
    const x = gridX + (index % 10) * pitch;
    const y = gridY + Math.floor(index / 10) * pitch;
    const delay = 0.12 + index * 0.0175;
    g += `<rect class="sq" ${animStyle(delay)} x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" fill="${fill}"/>`;
  });

  languages.forEach((language, index) => {
    const y = 104 + index * 23;
    const delay = 0.3 + index * 0.07;
    const label = truncate(language.name, 18);
    g += `<g class="fade" ${animStyle(delay)}>
<rect x="${legendX}" y="${y - 11}" width="11" height="11" rx="2" fill="${theme.languages[Math.min(index, theme.languages.length - 1)]}"/>
<text x="${legendX + 20}" y="${y}" font-size="13.5" fill="${theme.text}">${esc(label)}</text>
<text x="${w - 40}" y="${y}" font-size="13.5" fill="${theme.muted}" text-anchor="end">${language.cells}%</text>
</g>`;
  });

  const alt = `Top languages as a 10 by 10 grid where each square is one percent: ${languages.map((language) => `${language.name} ${language.cells}%`).join(', ')}.${usesSample ? ' Sample data.' : ''}`;
  return { svg: await svgShell({ w, h, theme, body: g }), alt };
}

async function renderStreak(theme) {
  const w = FULL;
  const h = 420;
  const source = github && github.contributions?.weeks?.length ? github : SAMPLE;
  const usesSample = source === SAMPLE;
  const weeks = source.contributions.weeks.slice(-53).map((week) => ({
    contributionDays: (week.contributionDays || []).slice(0, 7)
  }));

  const current = Number(source.streak?.current ?? 0);
  const longest = Number(source.streak?.longest ?? 0);
  const total = Number(source.contributions?.total ?? 0);

  const allDays = weeks.flatMap((week) => week.contributionDays).filter((day) => day && day.date);
  const firstDate = allDays[0]?.date || null;
  const lastDate = allDays[allDays.length - 1]?.date || null;

  const nonzero = allDays.map((day) => day.contributionCount || 0).filter((count) => count > 0).sort((a, b) => a - b);
  const quantile = (q) => (nonzero.length ? nonzero[Math.min(nonzero.length - 1, Math.floor((nonzero.length - 1) * q))] : 0);
  const q1 = quantile(0.25);
  const q2 = quantile(0.5);
  const q3 = quantile(0.75);
  const levelFor = (count) => {
    if (!count) return 0;
    if (count <= q1) return 1;
    if (count <= q2) return 2;
    if (count <= q3) return 3;
    return 4;
  };

  const streakDays = [];
  if (longest > 0 && source.streak?.longestStart && source.streak?.longestEnd) {
    const cursor = parseDay(source.streak.longestStart);
    const end = parseDay(source.streak.longestEnd);
    while (cursor <= end) {
      streakDays.push(utcDay(cursor));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }
  const streakOrder = new Map(streakDays.map((date, index) => [date, index]));
  const streakStep = streakDays.length > 1 ? Math.min(0.045, 1.2 / (streakDays.length - 1)) : 0.03;

  const cols = weeks.length || 53;
  const cell = 12;
  const cellGap = 4;
  const pitch = cell + cellGap;
  const gridX = 44;
  const gridY = 138;
  const gridW = cols * pitch - cellGap;
  const gridH = 7 * pitch - cellGap;

  let g = cardFrame(w, h, theme);
  g += `<text class="fade" ${animStyle(0.08)} x="${gridX}" y="52" font-size="18" fill="${theme.muted}" letter-spacing="3">CONTRIBUTION STREAK</text>`;
  if (usesSample) {
    g += `<text class="fade" ${animStyle(0.12)} x="${w - 44}" y="52" font-size="12" fill="${theme.muted}" text-anchor="end">Sample data</text>`;
  }

  let lastMonth = -1;
  weeks.forEach((week, weekIndex) => {
    const firstValid = (week.contributionDays || []).find((day) => day && day.date);
    if (!firstValid) return;
    const month = Number(firstValid.date.slice(5, 7)) - 1;
    if (month !== lastMonth && weekIndex < cols - 1) {
      lastMonth = month;
      g += `<text class="fade" ${animStyle(0.15 + (weekIndex / Math.max(1, cols - 1)) * 0.3)} x="${gridX + weekIndex * pitch}" y="${gridY - 14}" font-size="12" fill="${theme.muted}">${MONTHS[month]}</text>`;
    }
  });

  let graphCells = '';
  let streakOverlay = '';
  weeks.forEach((week, weekIndex) => {
    for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
      const day = week.contributionDays[dayIndex] || { date: '', contributionCount: 0 };
      const count = Number(day.contributionCount) || 0;
      const x = gridX + weekIndex * pitch;
      const y = gridY + dayIndex * pitch;
      const baseDelay = 0.06 + (weekIndex / Math.max(1, cols - 1)) * 0.78 + dayIndex * 0.004;
      graphCells += `<rect class="sq" ${animStyle(baseDelay)} x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${theme.shades[levelFor(count)]}"/>`;

      if (day.date && streakOrder.has(day.date)) {
        const streakDelay = 0.95 + streakOrder.get(day.date) * streakStep;
        streakOverlay += `<g class="sq" ${animStyle(streakDelay)}><rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${theme.accentFill}"/><rect x="${x + 4}" y="${y + 4}" width="4" height="4" rx="1" fill="#FFFFFF" fill-opacity="0.45"/></g>`;
      }
    }
  });
  g += `<g class="graph graph-soft" style="--d:0.1s">${graphCells}</g>`;
  g += streakOverlay;

  const legendY = gridY + gridH + 38;
  let legend = `<text x="${gridX}" y="${legendY + 11}" font-size="12" fill="${theme.muted}">Less</text>`;
  const legendStart = gridX + 40;
  for (let index = 0; index < 5; index += 1) {
    legend += `<rect x="${legendStart + index * (cell + cellGap)}" y="${legendY}" width="${cell}" height="${cell}" rx="3" fill="${theme.shades[index]}"/>`;
  }
  legend += `<text x="${legendStart + 5 * (cell + cellGap) + 4}" y="${legendY + 11}" font-size="12" fill="${theme.muted}">More</text>`;
  g += `<g class="fade" ${animStyle(0.45)}>${legend}</g>`;

  const sx = 944;
  const boxW = 292;
  const boxH = 86;
  const boxYs = [82, 176, 270];
  const sideStats = [
    {
      label: 'TOTAL CONTRIBUTIONS',
      value: total,
      dates: formatRange(firstDate, lastDate)
    },
    {
      label: 'CURRENT STREAK',
      value: current,
      dates: current > 0 ? formatRange(source.streak?.currentStart || lastDate, source.streak?.currentEnd || lastDate) : 'No active streak'
    },
    {
      label: 'LONGEST STREAK',
      value: longest,
      dates: longest > 0 ? formatRange(source.streak?.longestStart, source.streak?.longestEnd) : 'No streak yet'
    }
  ];

  sideStats.forEach((entry, index) => {
    const y = boxYs[index];
    g += `<g class="fade" ${animStyle(0.32 + index * 0.14)}>
<rect x="${sx}" y="${y}" width="${boxW}" height="${boxH}" rx="12" fill="${theme.shades[0]}" fill-opacity="0.5" stroke="${theme.border}"/>
<text x="${sx + 18}" y="${y + 23}" font-size="10.5" fill="${theme.muted}" letter-spacing="1.3">${entry.label}</text>
<text x="${sx + 18}" y="${y + 55}" font-size="28" fill="${theme.text}" font-weight="700">${formatNumber(entry.value)}</text>
<text x="${sx + 18}" y="${y + 74}" font-size="11" fill="${theme.muted}">${esc(entry.dates)}</text>
</g>`;
  });

  const alt = `Full year contribution graph. ${formatNumber(total)} contributions from ${formatDay(firstDate)} to ${formatDay(lastDate)}. Current streak ${current} days. Longest streak ${longest} days (${formatRange(source.streak?.longestStart, source.streak?.longestEnd)}), highlighted square by square.${usesSample ? ' Sample data.' : ''}`;
  return { svg: await svgShell({ w, h, theme, body: g }), alt };
}

async function renderProjectsHeading(theme) {
  const w = FULL;
  const h = 112;
  const count = PROJECTS.length;
  let g = cardFrame(w, h, theme);
  g += `<g class="fade" ${animStyle(0.1)}>
<text x="60" y="62" font-size="22" fill="${theme.text}" letter-spacing="3">PROJECTS</text>
<text x="${w - 60}" y="62" font-size="14" fill="${theme.muted}" text-anchor="end">${count} ${count === 1 ? 'repository' : 'repositories'}</text>
</g>`;
  for (let index = 0; index < 8; index += 1) {
    g += `<rect class="sq" ${animStyle(0.18 + index * 0.05)} x="${w - 60 - 8 * 18 + 7 + index * 18}" y="80" width="11" height="11" rx="2" fill="${theme.accentFill}"/>`;
  }
  return {
    svg: await svgShell({ w, h, theme, body: g }),
    alt: `Projects section heading: ${count} ${count === 1 ? 'repository' : 'repositories'}.`
  };
}

async function renderProject(project, theme) {
  const w = HALF;
  const h = 260;
  const lang = project.language || 'Code';
  const dotColor = LANGUAGE_DOTS[lang] || theme.accent;
  const title = truncate(project.name || 'project', 32);
  const description = String(project.description || '').trim();
  const lines = wrapLines(description, 62, 3);

  let g = cardFrame(w, h, theme);
  g += `<text class="fade" ${animStyle(0.12)} x="40" y="57" font-size="23" fill="${theme.text}" font-weight="700">${esc(title)}</text>`;
  g += `<g class="sq" ${animStyle(0.2)}>
<rect x="${w - 72}" y="34" width="30" height="30" rx="6" fill="${theme.shades[2]}"/>
<rect x="${w - 63}" y="43" width="12" height="12" rx="3" fill="${theme.bg}"/>
</g>`;

  let descSvg = '';
  lines.forEach((line, index) => {
    descSvg += `<text x="40" y="${97 + index * 25}" font-size="15.5" fill="${theme.muted}">${esc(line)}</text>`;
  });
  g += `<g class="fade" ${animStyle(0.26)}>${descSvg}</g>`;

  g += `<line class="fade" ${animStyle(0.32)} x1="40" y1="166" x2="${w - 40}" y2="166" stroke="${theme.border}" stroke-width="1.5"/>`;
  g += `<g class="fade" ${animStyle(0.38)}>
<circle cx="46" cy="188" r="6" fill="${dotColor}"/>
<text x="62" y="193" font-size="14" fill="${theme.text}">${esc(truncate(lang, 22))}</text>
</g>`;

  let tagX = 40;
  const tagY = 210;
  (project.tags || []).slice(0, 3).forEach((rawTag, index) => {
    const tag = truncate(rawTag, 18);
    const tagW = Math.max(58, tag.length * 7.2 + 24);
    if (tagX + tagW > w - 40) return;
    g += `<g class="fade" ${animStyle(0.44 + index * 0.08)}>
<rect x="${tagX}" y="${tagY}" width="${tagW}" height="26" rx="6" fill="${theme.shades[0]}" stroke="${theme.border}"/>
<text x="${tagX + tagW / 2}" y="${tagY + 17}" font-size="12" fill="${theme.muted}" text-anchor="middle">${esc(tag)}</text>
</g>`;
    tagX += tagW + 10;
  });

  return {
    svg: await svgShell({ w, h, theme, body: g }),
    alt: `Project ${project.name}: ${description} Main language: ${lang}. Tags: ${(project.tags || []).join(', ')}.`
  };
}

function linkSubtitle(href) {
  const raw = String(href || '').trim();
  if (raw.startsWith('mailto:')) {
    const address = raw.slice(7).split('?')[0];
    return truncate(address.split('@')[0], 25);
  }
  try {
    const url = new URL(raw);
    const host = url.hostname.replace(/^www\./, '');
    const parts = url.pathname.split('/').filter(Boolean);
    if (['instagram.com', 'github.com', 'x.com', 'twitter.com', 'threads.net'].includes(host) && parts[0]) {
      return truncate(`@${parts[0]}`, 26);
    }
    if (host === 'linkedin.com') {
      return truncate(parts.join('/') || host, 26);
    }
    return truncate(`${host}${url.pathname.replace(/\/$/, '')}`, 26);
  } catch {
    return truncate(raw.replace(/^https?:\/\//, ''), 26);
  }
}

async function renderLinkButton(label, href, iconName, theme) {
  const w = LINK_W;
  const h = 130;
  const icon = findIcon(iconName);
  const fallback = label.toLowerCase() === 'email' ? 'mail' : 'terminal';
  const subtitle = linkSubtitle(href);

  let g = cardFrame(w, h, theme);
  g += `<g class="sq" ${animStyle(0.14)}>
<rect x="16" y="16" width="${w - 32}" height="${h - 32}" rx="14" fill="${theme.shades[0]}" fill-opacity="0.55" stroke="${theme.border}"/>
</g>`;
  g += `<g class="sq" ${animStyle(0.26)}>${logoMarkup(icon, 36, 47, 34, theme.text, fallback)}</g>`;
  g += `<g class="fade" ${animStyle(0.34)}>
<text x="88" y="62" font-size="18" fill="${theme.text}" font-weight="700">${esc(label)}</text>
<text x="88" y="85" font-size="11.5" fill="${theme.muted}">${esc(subtitle)}</text>
</g>`;

  return {
    svg: await svgShell({ w, h, theme, body: g }),
    alt: `${label} link button${subtitle ? `: ${subtitle}` : ''}.`
  };
}

async function renderFooter(theme) {
  const w = FULL;
  const h = 140;
  const cells = 42;
  const cell = 18;
  const gap = 4;
  const pitch = cell + gap;
  const barX = 50;
  const barY = 76;

  let g = cardFrame(w, h, theme);
  g += `<g class="fade" ${animStyle(0.08)}>
<text x="50" y="52" font-size="20" fill="${theme.muted}">$</text>
<text x="72" y="52" font-size="21" fill="${theme.text}">git push origin main</text>
</g>`;

  for (let index = 0; index < cells; index += 1) {
    const x = barX + index * pitch;
    g += `<rect class="fade" ${animStyle(0.12)} x="${x}" y="${barY}" width="${cell}" height="${cell}" rx="4" fill="${theme.shades[0]}"/>`;
    g += `<rect class="sq" ${animStyle(0.18 + index * 0.028)} x="${x}" y="${barY}" width="${cell}" height="${cell}" rx="4" fill="${theme.accentFill}"/>`;
  }

  g += `<text class="fade" ${animStyle(2.24)} x="${w - 50}" y="${barY + 16}" font-size="17" fill="${theme.accent}" text-anchor="end">Everything up-to-date</text>`;

  return {
    svg: await svgShell({ w, h, theme, body: g }),
    alt: 'Terminal line "git push origin main", a square progress bar that fills, then "Everything up-to-date".'
  };
}

function pictureMarkup(name, alt, width, href = '') {
  const light = `profile/cards/${name}-light.svg`;
  const dark = `profile/cards/${name}-dark.svg`;
  const picture = `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="${dark}">
  <source media="(prefers-color-scheme: light)" srcset="${light}">
  <img src="${light}" alt="${esc(alt)}" width="${width}">
</picture>`;
  return href ? `<a href="${esc(href)}">${picture}</a>` : picture;
}

async function writeReadme(cards) {
  const alt = (name) => cards.light[name].alt;
  const links = getLinks();

  const sections = [];
  sections.push('<!-- Generated by profile/render.mjs. Edit profile/config.json, then run npm run render. -->');
  sections.push(pictureMarkup('header', alt('header'), '100%'));
  sections.push(pictureMarkup('about', alt('about'), '100%'));
  sections.push(pictureMarkup('stack', alt('stack'), '100%'));
  sections.push(
    `${pictureMarkup('stats', alt('stats'), '49%')}\n${pictureMarkup('languages', alt('languages'), '49%')}`
  );
  sections.push(pictureMarkup('streak', alt('streak'), '100%'));
  sections.push(pictureMarkup('projects-heading', alt('projects-heading'), '100%'));
  sections.push(
    PROJECTS.map((project, index) => pictureMarkup(`project-${index}`, alt(`project-${index}`), '49%', project.link)).join('\n')
  );
  sections.push(links.map((link) => pictureMarkup(`link-${link.key}`, alt(`link-${link.key}`), '23%', link.href)).join('\n'));
  sections.push(pictureMarkup('footer', alt('footer'), '100%'));

  await fs.writeFile(path.join(root, 'README.md'), `${sections.join('\n\n')}\n`);
}

async function main() {
  const outDir = path.join(root, 'profile/cards');
  await fs.mkdir(outDir, { recursive: true });

  for (const entry of await fs.readdir(outDir)) {
    if (entry.endsWith('.svg')) await fs.unlink(path.join(outDir, entry));
  }

  const cards = { light: {}, dark: {} };
  const links = getLinks();

  for (const themeName of ['light', 'dark']) {
    const theme = THEMES[themeName];
    const output = cards[themeName];

    output.header = await renderHeader(theme);
    output.about = await renderAbout(theme);
    output.stack = await renderStack(theme);
    output.stats = await renderStats(theme);
    output.languages = await renderLanguages(theme);
    output.streak = await renderStreak(theme);
    output['projects-heading'] = await renderProjectsHeading(theme);

    for (const [index, project] of PROJECTS.entries()) {
      output[`project-${index}`] = await renderProject(project, theme);
    }
    for (const link of links) {
      output[`link-${link.key}`] = await renderLinkButton(link.label, link.href, link.iconName, theme);
    }
    output.footer = await renderFooter(theme);

    for (const [name, card] of Object.entries(output)) {
      await fs.writeFile(path.join(outDir, `${name}-${themeName}.svg`), card.svg);
    }
  }

  await writeReadme(cards);
  const count = Object.keys(cards.light).length * 2;
  console.log(`Rendered ${count} SVG cards to profile/cards and wrote README.md${isSample ? ' (sample data is labelled)' : ''}.`);
}

await main();
