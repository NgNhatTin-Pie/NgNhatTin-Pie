import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const ROOT = path.resolve(import.meta.dirname, '..');
const CFG = JSON.parse(fs.readFileSync(path.join(ROOT, 'profile', 'config.json'), 'utf8'));
const CARDS_DIR = path.join(ROOT, 'profile', 'cards');
const DATA_PATH = path.join(ROOT, 'profile', 'data', 'github.json');
fs.mkdirSync(CARDS_DIR, { recursive: true });

const JBM_BUF = fs.readFileSync(path.join(ROOT, 'profile', 'fonts', 'JetBrainsMono-Regular.ttf'));
const SG_BUF = fs.readFileSync(path.join(ROOT, 'profile', 'fonts', 'SpaceGrotesk-Bold.ttf'));

// 5x7 crisp bitmap glyphs for Header Name Matrix
const PIXEL_FONT_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11100', '10010', '10001', '10001', '10001', '10010', '11100'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  ' ': ['000', '000', '000', '000', '000', '000', '000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '.': ['000', '000', '000', '000', '000', '010', '000'],
};

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function hashSeed(str) {
  const b = crypto.createHash('sha1').update(String(str)).digest();
  return b.readUInt32BE(0);
}

function makeRng(seed) {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(x ^ (x >>> 15), 2246822507) + Math.imul(x ^ (x >>> 13), 3266489909)) >>> 0;
    return (x >>> 0) / 4294967296;
  };
}

function getSiIcon(slug) {
  const cap = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1).toLowerCase();
  const hit = simpleIcons[cap] || Object.values(simpleIcons).find((v) => v && v.slug === slug);
  if (hit?.path) return { path: hit.path, hex: `#${hit.hex}` };
  return {
    path: 'M12 2L2 7l10 5 10-5-10-5Zm0 10L2 7v10l10 5 10-5V7l-10 5Z',
    hex: '#22D3EE',
  };
}

function buildSampleData() {
  const rng = makeRng(20261227);
  const weeks = [];
  const baseDate = new Date('2026-01-01T00:00:00Z');
  for (let w = 0; w < 52; w++) {
    const contributionDays = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(baseDate.getTime() + (w * 7 + d) * 86400000);
      const isStreak = w >= 24 && w <= 30 && !(w === 24 && d < 2);
      const r = rng();
      const cnt = isStreak ? Math.floor(3 + r * 11) : (r < 0.34 ? 0 : Math.floor(r * 9));
      contributionDays.push({ date: dt.toISOString().slice(0, 10), contributionCount: cnt });
    }
    weeks.push({ contributionDays });
  }
  return {
    sample: true,
    stats: { commits: 428, prs: 27, issues: 19, stars: 34, repos: 12 },
    languages: [
      { name: 'C++', color: '#8B5CF6', pct: 34 },
      { name: 'JavaScript', color: '#22D3EE', pct: 31 },
      { name: 'Python', color: '#38BDF8', pct: 16 },
      { name: 'CSS', color: '#F472B6', pct: 10 },
      { name: 'TypeScript', color: '#3B82F6', pct: 6 },
      { name: 'Shell', color: '#10B981', pct: 3 },
    ],
    streak: {
      total: 1284,
      current: 14,
      currentRange: 'Dec 14 → Dec 27',
      longest: 47,
      longestRange: 'Jun 18 → Aug 03',
    },
    weeks,
  };
}

async function computeAvatarDataUri() {
  const avPath = path.join(ROOT, CFG.avatar.file);
  const meta = await sharp(avPath).metadata();
  const w = meta.width || 1000;
  const h = meta.height || 1000;
  const cropSize = Math.round(Math.min(w, h) * (CFG.avatar.crop?.sizePct || 0.48));
  const left = Math.max(0, Math.min(w - cropSize, Math.round(w * (CFG.avatar.crop?.leftPct || 0.26))));
  const top = Math.max(0, Math.min(h - cropSize, Math.round(h * (CFG.avatar.crop?.topPct || 0.13))));

  const buf = await sharp(avPath)
    .extract({ left, top, width: cropSize, height: cropSize })
    .resize(330, 330, { fit: 'cover' })
    .modulate({ saturation: 1.08, brightness: 1.03 })
    .sharpen()
    .jpeg({ quality: 92 })
    .toBuffer();

  return `data:image/jpeg;base64,${buf.toString('base64')}`;
}

async function fontStyles(monoChars, displayChars = '') {
  const mChars = [...new Set(('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:/-→+*()%#' + monoChars).split(''))].join('');
  const dChars = [...new Set(('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:/-+&' + displayChars).split(''))].join('');
  const [mSub, dSub] = await Promise.all([
    subsetFont(JBM_BUF, mChars, { targetFormat: 'woff2' }),
    subsetFont(SG_BUF, dChars, { targetFormat: 'woff2' }),
  ]);
  return `
    @font-face {
      font-family: 'JBM';
      font-weight: 400 700;
      src: url('data:font/woff2;base64,${mSub.toString('base64')}') format('woff2');
    }
    @font-face {
      font-family: 'SGB';
      font-weight: 700;
      src: url('data:font/woff2;base64,${dSub.toString('base64')}') format('woff2');
    }
  `;
}

function wrapSvg({ w, h, fontsCss, styles, body, title }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
  <style>
    ${fontsCss}
    * { box-sizing: border-box; }
    text { font-family: 'JBM', monospace; }
    .disp { font-family: 'SGB', 'JBM', sans-serif; font-weight: 700; }
    ${styles}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation: none !important; transition: none !important; opacity: 1 !important; transform: none !important; stroke-dashoffset: 0 !important; }
    }
  </style>
  ${body}
</svg>\n`;
}

function cardFrame(pal, w, h, extraDefs = '') {
  return `
  <defs>
    <linearGradient id="cbg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${pal.bg}"/>
      <stop offset="100%" stop-color="${pal.surface}"/>
    </linearGradient>
    <linearGradient id="cyber" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${pal.accent}"/>
      <stop offset="100%" stop-color="${pal.accent2}"/>
    </linearGradient>
    <radialGradient id="halo1" cx="0.14" cy="0.18" r="0.6">
      <stop offset="0%" stop-color="${pal.accent}" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="${pal.accent}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="halo2" cx="0.88" cy="0.86" r="0.58">
      <stop offset="0%" stop-color="${pal.accent2}" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="${pal.accent2}" stop-opacity="0"/>
    </radialGradient>
    ${extraDefs}
  </defs>
  <rect x="0.75" y="0.75" width="${w - 1.5}" height="${h - 1.5}" rx="18" fill="url(#cbg)" stroke="${pal.border}" stroke-width="1.5"/>
  <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="url(#halo1)"/>
  <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="url(#halo2)"/>
  `;
}

// 1. HEADER CARD (1280x420): High-res cropped portrait HUD + 5x7 matrix name + telemetry badge
async function renderHeader(mode, pal, avatarDataUri) {
  const isDark = mode === 'dark';
  const w = 1280, h = 420;
  const textBag = CFG.displayName + CFG.shortName + CFG.role + CFG.location + CFG.tagline + CFG.username + 'PIENOIR CORE ONLINE';
  const fontsCss = await fontStyles(textBag, textBag);

  // Right: 5x7 pixel matrix name ("NHAT TIN")
  const chars = CFG.shortName.toUpperCase().split('');
  const colsList = [];
  for (const ch of chars) {
    const g = PIXEL_FONT_5X7[ch] || PIXEL_FONT_5X7[' '];
    for (let c = 0; c < g[0].length; c++) {
      colsList.push(g.map((r) => r[c] === '1'));
    }
    colsList.push(Array(7).fill(false));
  }
  const mxX = 432, mxY = 58, mCell = 15, mStep = 17.5;
  const rng = makeRng(4242);
  let nameMatrix = '';
  for (let c = 0; c < colsList.length; c++) {
    for (let r = 0; r < 7; r++) {
      const px = mxX + c * mStep;
      const py = mxY + r * mStep;
      const on = colsList[c][r];
      const d = (c * 0.032 + r * 0.018).toFixed(2);
      if (on) {
        const useAccent2 = c > colsList.length * 0.56;
        const fillCol = useAccent2 ? (isDark ? '#FB7185' : pal.accent2) : pal.accent;
        nameMatrix += `<rect class="m-on" x="${px}" y="${py}" width="${mCell}" height="${mCell}" rx="4" fill="${fillCol}" style="--d:${d}s"/>`;
      } else if (rng() > 0.35) {
        const bgCol = isDark ? pal.shades[0] : '#FDE8EC';
        nameMatrix += `<rect class="m-bg" x="${px}" y="${py}" width="${mCell}" height="${mCell}" rx="4" fill="${bgCol}"/>`;
      }
    }
  }

  const styles = `
    @keyframes mLetter {
      0%, 85%, 100% { opacity: 1; filter: saturate(1); }
      3% { opacity: 0.35; }
      22% { opacity: 1; }
    }
    @keyframes beamSweep {
      0% { transform: translateX(-260px); opacity: 0; }
      16% { opacity: 0.55; }
      42% { transform: translateX(920px); opacity: 0; }
      100% { transform: translateX(920px); opacity: 0; }
    }
    @keyframes pulseDot {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.45; }
    }
    .m-on { animation: mLetter 12s ease-in-out var(--d) infinite; }
    .beam { animation: beamSweep 12s ease-in-out infinite; }
    .live-dot { animation: pulseDot 2.2s ease-in-out infinite; }
  `;

  const body = `
    ${cardFrame(pal, w, h, `
      <clipPath id="nameClip"><rect x="426" y="48" width="820" height="145" rx="8"/></clipPath>
      <clipPath id="avClip"><rect x="46" y="46" width="328" height="328" rx="22"/></clipPath>
      <linearGradient id="beamG" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#fff" stop-opacity="0"/>
        <stop offset="50%" stop-color="#fff" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="#fff" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="avRim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${pal.accent}"/>
        <stop offset="100%" stop-color="${pal.accent2}"/>
      </linearGradient>
      <linearGradient id="avVig" x1="0" y1="0.7" x2="0" y2="1">
        <stop offset="0%" stop-color="#060405" stop-opacity="0"/>
        <stop offset="100%" stop-color="#060405" stop-opacity="0.38"/>
      </linearGradient>
    `)}
    <!-- Clean Portrait Frame -->
    <rect x="44" y="44" width="332" height="332" rx="24" fill="${isDark ? '#1A080C' : '#FFE8EC'}" stroke="url(#avRim)" stroke-width="2.5"/>
    <image href="${avatarDataUri}" x="46" y="46" width="328" height="328" preserveAspectRatio="xMidYMid slice" clip-path="url(#avClip)"/>
    <g clip-path="url(#avClip)">
      <rect x="46" y="46" width="328" height="328" fill="url(#avVig)"/>
    </g>
    <path d="M32 58V32H58M360 32H386V58M32 362V388H58M360 388H386V362" fill="none" stroke="url(#cyber)" stroke-width="2.5" stroke-linecap="round"/>

    <!-- 5x7 Pixel Matrix Name + Beam Sweep -->
    ${nameMatrix}
    <g clip-path="url(#nameClip)">
      <rect class="beam" x="430" y="48" width="180" height="150" fill="url(#beamG)" transform="skewX(-18)"/>
    </g>

    <!-- Display Name + Role + Compact Pills -->
    <text class="disp" x="434" y="236" font-size="34" fill="${pal.text}">${esc(CFG.displayName)}</text>
    <text x="434" y="280" font-size="20" font-weight="600" fill="${pal.muted}">${esc(CFG.role)}</text>

    <rect x="434" y="320" width="248" height="44" rx="12" fill="${isDark ? '#17080C' : '#FFF1F3'}" stroke="${pal.border}"/>
    <circle class="live-dot" cx="458" cy="342" r="5.5" fill="${pal.accent}"/>
    <text x="476" y="348" font-size="16" font-weight="700" fill="${pal.text}">${esc(CFG.location)}</text>

    <rect x="698" y="320" width="218" height="44" rx="12" fill="${isDark ? '#17080C' : '#FFF1F3'}" stroke="${pal.border}"/>
    <rect x="718" y="335" width="14" height="14" rx="4" fill="${pal.accent2}"/>
    <text x="742" y="348" font-size="16" font-weight="700" fill="${pal.text}">pienoir.site</text>
  `;
  return wrapSvg({ w, h, fontsCss, styles, body, title: `${CFG.displayName} Header Card (${mode})` });
}

// 2. CROSS-PLATFORM BENTO SHOWCASE (1280x208)
async function renderPlatforms(mode, pal) {
  const isDark = mode === 'dark';
  const w = 1280, h = 208;
  const textBag = CFG.platforms.map((p) => p.title + p.sub).join('');
  const fontsCss = await fontStyles(textBag, textBag);

  const tiles = CFG.platforms.map((p, i) => {
    const x = 28 + i * 310;
    const ico = getSiIcon(p.icon);
    const delay = (i * 0.14).toFixed(2);
    const acc = i % 2 === 0 ? pal.accent : pal.accent2;
    return `
      <g class="ptile" style="--d:${delay}s">
        <rect x="${x}" y="24" width="294" height="160" rx="16" fill="${isDark ? '#14070B' : '#FFF4F5'}" stroke="${pal.border}" stroke-width="1.5"/>
        <rect x="${x + 20}" y="44" width="48" height="48" rx="12" fill="${isDark ? '#240A10' : '#FFE8EC'}" stroke="${acc}" stroke-opacity="0.55"/>
        <g transform="translate(${x + 29}, 53) scale(1.25)">
          <path d="${ico.path}" fill="${acc}"/>
        </g>
        <text class="disp" x="${x + 20}" y="128" font-size="23" fill="${pal.text}">${esc(p.title)}</text>
        <text x="${x + 20}" y="158" font-size="16.5" fill="${pal.muted}">${esc(p.sub)}</text>
      </g>
    `;
  }).join('');

  const styles = `
    @keyframes tilePop {
      0%, 84%, 100% { opacity: 1; transform: translateY(0); }
      5% { opacity: 0.65; transform: translateY(4px); }
      20% { opacity: 1; transform: translateY(0); }
    }
    .ptile { animation: tilePop 12s cubic-bezier(0.22,1,0.36,1) var(--d) infinite; }
  `;
  const body = `
    ${cardFrame(pal, w, h)}
    ${tiles}
  `;
  return wrapSvg({ w, h, fontsCss, styles, body, title: `Platforms (${mode})` });
}

// 3. ABOUT GIT GRAPH CARD (1280x220)
async function renderAbout(mode, pal) {
  const isDark = mode === 'dark';
  const w = 1280, h = 220;
  const textBag = CFG.about.map((a) => a.msg + a.date + hashSeed(a.msg).toString(16)).join('') + '$ git log';
  const fontsCss = await fontStyles(textBag, textBag);

  const rows = CFG.about.slice(0, 3).map((item, idx) => {
    const y = 86 + idx * 48;
    const sha = crypto.createHash('sha1').update(item.msg).digest('hex').slice(0, 7);
    const delay = (idx * 0.16).toFixed(2);
    const isHead = idx === 0;
    const dotCol = isHead ? pal.accent : (idx === 1 ? pal.accent2 : pal.gold);
    return `
      <g class="gline" style="--d:${delay}s">
        <circle cx="52" cy="${y}" r="${isHead ? 8 : 6}" fill="${dotCol}" stroke="${pal.bg}" stroke-width="2"/>
        <text x="82" y="${y + 6}" font-size="17" font-weight="700" fill="${pal.gold}">${sha}</text>
        <text x="180" y="${y + 6}" font-size="18.5" font-weight="600" fill="${pal.text}">${esc(item.msg)}</text>
        <text x="1246" y="${y + 6}" text-anchor="end" font-size="16" font-weight="600" fill="${pal.muted}">${esc(item.date)}</text>
      </g>
    `;
  }).join('');

  const styles = `
    @keyframes lineDraw {
      0%, 84%, 100% { stroke-dashoffset: 0; }
      4% { stroke-dashoffset: 180; }
      25% { stroke-dashoffset: 0; }
    }
    @keyframes rowIn {
      0%, 84%, 100% { opacity: 1; transform: translateX(0); }
      5% { opacity: 0.65; transform: translateX(-5px); }
      22% { opacity: 1; transform: translateX(0); }
    }
    .gpath { stroke-dasharray: 180; animation: lineDraw 12s ease-out infinite; }
    .gline { animation: rowIn 12s ease-out var(--d) infinite; }
  `;
  const body = `
    ${cardFrame(pal, w, h)}
    <rect x="28" y="20" width="1224" height="36" rx="10" fill="${isDark ? '#17080C' : '#FFF0F2'}" stroke="${pal.border}"/>
    <circle cx="48" cy="38" r="5" fill="#F43F5E"/><circle cx="66" cy="38" r="5" fill="#F59E0B"/><circle cx="84" cy="38" r="5" fill="#10B981"/>
    <text x="108" y="43.5" font-size="15.5" font-weight="700" fill="${pal.muted}">$ git log</text>
    <line class="gpath" x1="52" y1="86" x2="52" y2="182" stroke="url(#cyber)" stroke-width="3"/>
    ${rows}
  `;
  return wrapSvg({ w, h, fontsCss, styles, body, title: `About Git Graph (${mode})` });
}

// 4. TECH STACK 8x2 TILES (1280x284)
async function renderStack(mode, pal) {
  const isDark = mode === 'dark';
  const w = 1280, h = 284;
  const textBag = CFG.stack.map((s) => s.name).join('') + 'TECH STACK';
  const fontsCss = await fontStyles(textBag, textBag);

  const tiles = CFG.stack.slice(0, 16).map((t, idx) => {
    const col = idx % 8;
    const row = Math.floor(idx / 8);
    const x = 28 + col * 154;
    const y = 64 + row * 102;
    const ico = getSiIcon(t.slug);
    const delay = (idx * 0.045).toFixed(2);
    const acc = idx % 2 === 0 ? pal.accent : pal.accent2;
    return `
      <g class="stile" style="--d:${delay}s">
        <rect x="${x}" y="${y}" width="142" height="90" rx="14" fill="${isDark ? '#14070B' : '#FFF3F5'}" stroke="${pal.border}"/>
        <circle cx="${x + 126}" cy="${y + 15}" r="3.5" fill="${acc}"/>
        <g transform="translate(${x + 56}, ${y + 16}) scale(1.25)">
          <path d="${ico.path}" fill="${acc}"/>
        </g>
        <text x="${x + 71}" y="${y + 72}" text-anchor="middle" font-size="15.5" font-weight="700" fill="${pal.text}">${esc(t.name)}</text>
      </g>
    `;
  }).join('');

  const styles = `
    @keyframes flipTile {
      0%, 84%, 100% { opacity: 1; transform: scaleY(1); }
      4% { opacity: 0.65; transform: scaleY(0.88); }
      18% { opacity: 1; transform: scaleY(1); }
    }
    .stile { transform-box: fill-box; transform-origin: center; animation: flipTile 12s ease-in-out var(--d) infinite; }
  `;
  const body = `
    ${cardFrame(pal, w, h)}
    <text x="28" y="42" font-size="17" font-weight="700" letter-spacing="0.09em" fill="${pal.muted}">TECH STACK</text>
    ${tiles}
  `;
  return wrapSvg({ w, h, fontsCss, styles, body, title: `Tech Stack Matrix (${mode})` });
}

// 5. STATS HALF-WIDTH TOWERS (630x330)
async function renderStats(mode, pal, telemetry) {
  const isDark = mode === 'dark';
  const w = 630, h = 330;
  const items = [
    { label: 'Commits', val: telemetry.stats.commits, col: pal.accent },
    { label: 'PRs', val: telemetry.stats.prs, col: '#FB7185' },
    { label: 'Issues', val: telemetry.stats.issues, col: '#F43F5E' },
    { label: 'Stars', val: telemetry.stats.stars, col: pal.gold },
    { label: 'Repos', val: telemetry.stats.repos, col: pal.accent2 },
  ];
  const textBag = items.map((i) => i.label + String(i.val)).join('') + 'TELEMETRY Sample';
  const fontsCss = await fontStyles(textBag, textBag);

  const maxLog = Math.max(...items.map((i) => Math.log10(i.val + 1)), 0.5);
  let colsSvg = '';
  items.forEach((it, idx) => {
    const cx = 64 + idx * 114;
    const blocks = it.val === 0 ? 1 : Math.max(2, Math.min(11, Math.round((Math.log10(it.val + 1) / maxLog) * 11)));
    for (let b = 0; b < blocks; b++) {
      const by = 242 - b * 14;
      const delay = (idx * 0.08 + b * 0.035).toFixed(2);
      const fill = b === blocks - 1 ? it.col : pal.shades[Math.min(6, Math.max(1, b % 6 + 1))];
      colsSvg += `<rect class="blk" x="${cx}" y="${by}" width="56" height="10" rx="3" fill="${fill}" style="--d:${delay}s"/>`;
    }
    const topY = 242 - blocks * 14 - 10;
    colsSvg += `<text class="disp" x="${cx + 28}" y="${topY}" text-anchor="middle" font-size="22" fill="${pal.text}">${it.val}</text>`;
    colsSvg += `<text x="${cx + 28}" y="284" text-anchor="middle" font-size="16.5" font-weight="600" fill="${pal.muted}">${it.label}</text>`;
  });

  const styles = `
    @keyframes dropBlk {
      0%, 84%, 100% { opacity: 1; transform: translateY(0); }
      4% { opacity: 0; transform: translateY(-14px); }
      20% { opacity: 1; transform: translateY(0); }
    }
    .blk { animation: dropBlk 12s cubic-bezier(0.22,1,0.36,1) var(--d) infinite; }
  `;
  const body = `
    ${cardFrame(pal, w, h)}
    <text x="28" y="42" font-size="17" font-weight="700" letter-spacing="0.09em" fill="${pal.muted}">TELEMETRY</text>
    ${telemetry.sample ? `<rect x="506" y="21" width="96" height="26" rx="13" fill="${isDark ? '#240A10' : '#FEF3C7'}" stroke="${pal.gold}" stroke-opacity="0.5"/><text x="554" y="39" text-anchor="middle" font-size="12" font-weight="700" fill="${pal.gold}">Sample</text>` : ''}
    ${colsSvg}
  `;
  return wrapSvg({ w, h, fontsCss, styles, body, title: `GitHub Telemetry (${mode})` });
}

// 6. LANGUAGES HALF-WIDTH 10x10 PERCENTAGE MATRIX (630x330)
async function renderLanguages(mode, pal, telemetry) {
  const isDark = mode === 'dark';
  const w = 630, h = 330;
  const rawLangs = telemetry.languages.filter((l) => l.pct > 0);
  const langs = (rawLangs.length ? rawLangs : telemetry.languages).slice(0, 6);
  const textBag = langs.map((l) => l.name + l.pct + '%').join('') + 'LANGUAGES Sample';
  const fontsCss = await fontStyles(textBag, textBag);

  const cellColors = [];
  for (const l of langs) {
    const count = Math.max(1, Math.round(l.pct));
    for (let i = 0; i < count && cellColors.length < 100; i++) cellColors.push(l.color);
  }
  while (cellColors.length < 100) cellColors.push(langs[langs.length - 1]?.color || pal.accent);

  let gridSvg = '';
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = 32 + c * 23;
    const y = 74 + r * 23;
    const d = (i * 0.014).toFixed(2);
    gridSvg += `<rect class="lpx" x="${x}" y="${y}" width="19" height="19" rx="4" fill="${cellColors[i]}" style="--d:${d}s"/>`;
  }

  const legend = langs.map((l, idx) => {
    const ly = 96 + idx * 40;
    return `
      <rect x="290" y="${ly - 13}" width="15" height="15" rx="4" fill="${l.color}"/>
      <text x="316" y="${ly}" font-size="18.5" font-weight="700" fill="${pal.text}">${esc(l.name)}</text>
      <text x="598" y="${ly}" text-anchor="end" font-size="18.5" font-weight="700" fill="${pal.muted}">${l.pct}%</text>
    `;
  }).join('');

  const styles = `
    @keyframes fillSq {
      0%, 84%, 100% { opacity: 1; transform: scale(1); }
      4% { opacity: 0.62; transform: scale(0.84); }
      20% { opacity: 1; transform: scale(1); }
    }
    .lpx { transform-box: fill-box; transform-origin: center; animation: fillSq 12s ease-out var(--d) infinite; }
  `;
  const body = `
    ${cardFrame(pal, w, h)}
    <text x="28" y="42" font-size="17" font-weight="700" letter-spacing="0.09em" fill="${pal.muted}">LANGUAGES</text>
    ${telemetry.sample ? `<rect x="506" y="21" width="96" height="26" rx="13" fill="${isDark ? '#240A10' : '#FEF3C7'}" stroke="${pal.gold}" stroke-opacity="0.5"/><text x="554" y="39" text-anchor="middle" font-size="12" font-weight="700" fill="${pal.gold}">Sample</text>` : ''}
    ${gridSvg}
    ${legend}
  `;
  return wrapSvg({ w, h, fontsCss, styles, body, title: `Languages 10x10 Grid (${mode})` });
}

// 7. STREAK & ANNUAL MATRIX HEATMAP (1280x264)
async function renderStreak(mode, pal, telemetry) {
  const isDark = mode === 'dark';
  const w = 1280, h = 264;
  const st = telemetry.streak;
  const textBag = `HEATMAP TOTAL CURRENT LONGEST ${st.total} ${st.current} ${st.longest} Sample days`;
  const fontsCss = await fontStyles(textBag, textBag);

  let heatSvg = '';
  const weeks = telemetry.weeks.slice(-52);
  weeks.forEach((wk, wi) => {
    (wk.contributionDays || []).forEach((d, di) => {
      const cnt = Number(d.contributionCount || 0);
      const lvl = cnt === 0 ? 0 : cnt < 3 ? 2 : cnt < 6 ? 4 : cnt < 10 ? 5 : 6;
      const fill = pal.shades[lvl];
      const delay = (wi * 0.025 + di * 0.01).toFixed(2);
      heatSvg += `<rect class="hpx" x="${30 + wi * 15.6}" y="${78 + di * 20}" width="12.5" height="12.5" rx="3" fill="${fill}" style="--d:${delay}s"/>`;
    });
  });

  const statsPanel = `
    <rect x="866" y="62" width="384" height="174" rx="16" fill="${isDark ? '#14070B' : '#FFF3F5'}" stroke="${pal.border}"/>
    <text x="894" y="102" font-size="16" font-weight="700" fill="${pal.muted}">TOTAL</text>
    <text class="disp" x="1222" y="104" text-anchor="end" font-size="28" fill="${pal.accent}">${st.total}</text>
    <line x1="894" y1="120" x2="1222" y2="120" stroke="${pal.border}"/>
    <text x="894" y="156" font-size="16" font-weight="700" fill="${pal.muted}">CURRENT STREAK</text>
    <text class="disp" x="1222" y="158" text-anchor="end" font-size="26" fill="${pal.text}">${st.current}d</text>
    <line x1="894" y1="174" x2="1222" y2="174" stroke="${pal.border}"/>
    <text x="894" y="210" font-size="16" font-weight="700" fill="${pal.muted}">LONGEST STREAK</text>
    <text class="disp" x="1222" y="212" text-anchor="end" font-size="26" fill="${pal.accent2}">${st.longest}d</text>
  `;

  const styles = `
    @keyframes heatPulse {
      0%, 84%, 100% { opacity: 1; }
      5% { opacity: 0.6; }
      26% { opacity: 1; }
    }
    .hpx { animation: heatPulse 12s ease-in-out var(--d) infinite; }
  `;
  const body = `
    ${cardFrame(pal, w, h)}
    <text x="28" y="42" font-size="17" font-weight="700" letter-spacing="0.09em" fill="${pal.muted}">CONTRIBUTION HEATMAP</text>
    ${telemetry.sample ? `<rect x="1154" y="21" width="96" height="26" rx="13" fill="${isDark ? '#240A10' : '#FEF3C7'}" stroke="${pal.gold}" stroke-opacity="0.5"/><text x="1202" y="39" text-anchor="middle" font-size="12" font-weight="700" fill="${pal.gold}">Sample</text>` : ''}
    ${heatSvg}
    ${statsPanel}
  `;
  return wrapSvg({ w, h, fontsCss, styles, body, title: `Contribution Streak Heatmap (${mode})` });
}

// 8. PROJECTS SECTION HEADING + 4 PROJECT CARDS
async function renderProjectsHead(mode, pal) {
  const w = 1280, h = 68;
  const fontsCss = await fontStyles('PROJECTS', 'PROJECTS');
  const body = `
    ${cardFrame(pal, w, h)}
    <rect x="28" y="26" width="16" height="16" rx="4" fill="${pal.accent}"/>
    <text class="disp" x="58" y="42" font-size="22" fill="${pal.text}">PROJECTS</text>
  `;
  return wrapSvg({ w, h, fontsCss, styles: '', body, title: `Featured Projects Header (${mode})` });
}

async function renderProjectCard(mode, pal, proj, idx) {
  const isDark = mode === 'dark';
  const w = 630, h = 216;
  const textBag = proj.name + proj.desc + proj.lang + proj.tags.join('');
  const fontsCss = await fontStyles(textBag, textBag);
  const acc = idx % 2 === 0 ? pal.accent : pal.accent2;

  const tagsSvg = proj.tags.slice(0, 3).map((tg, ti) => {
    const tx = 28 + ti * 126;
    return `
      <rect x="${tx}" y="156" width="114" height="32" rx="10" fill="${isDark ? '#1A080D' : '#FFF0F2'}" stroke="${pal.border}"/>
      <text x="${tx + 57}" y="177" text-anchor="middle" font-size="14.5" font-weight="700" fill="${acc}">${esc(tg)}</text>
    `;
  }).join('');

  // Word-wrap desc safely in 2 lines for crisp 17.5px typography
  const words = proj.desc.split(' ');
  let l1 = '', l2 = '';
  for (const wd of words) {
    if ((l1 + ' ' + wd).trim().length <= 42 && !l2) l1 = (l1 + ' ' + wd).trim();
    else l2 = (l2 + ' ' + wd).trim();
  }

  const styles = `
    @keyframes dotBlink { 0%,100% { opacity: 1; } 50% { opacity: 0.35; } }
    .pdot { animation: dotBlink 2.4s ease-in-out ${(idx * 0.4).toFixed(1)}s infinite; }
  `;
  const body = `
    ${cardFrame(pal, w, h)}
    <rect class="pdot" x="28" y="34" width="12" height="12" rx="3" fill="${acc}"/>
    <text class="disp" x="52" y="48" font-size="26" fill="${pal.text}">${esc(proj.name)}</text>
    <circle cx="598" cy="39" r="5" fill="${proj.langColor}"/>
    <text x="586" y="44" text-anchor="end" font-size="16" font-weight="700" fill="${pal.muted}">${esc(proj.lang)}</text>
    <text x="28" y="96" font-size="18" fill="${pal.muted}">${esc(l1)}</text>
    ${l2 ? `<text x="28" y="124" font-size="18" fill="${pal.muted}">${esc(l2.slice(0, 44))}</text>` : ''}
    ${tagsSvg}
  `;
  return wrapSvg({ w, h, fontsCss, styles, body, title: `${proj.name} Project Card (${mode})` });
}

// 9. LINKS (4 BUTTONS) & FOOTER CARD
async function renderLinkCard(mode, pal, lk, idx) {
  const isDark = mode === 'dark';
  const w = 296, h = 96;
  const textBag = lk.label + lk.handle;
  const fontsCss = await fontStyles(textBag, textBag);
  const acc = idx % 2 === 0 ? pal.accent : pal.accent2;
  const iconMap = {
    globe: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 0 1-2.5-15.6C8.5 7 8 9.4 8 12s.5 5 1.5 7.6ZM4.1 11h3.8c0-2 .4-4 1-5.6A8 8 0 0 0 4.1 11Zm3.8 2H4.1a8 8 0 0 0 4.8 5.6c-.6-1.6-1-3.6-1-5.6Zm4.1 7c1-2.6 1.5-5 1.5-7.6s-.5-5-1.5-7.6A8 8 0 0 1 19.9 11h-3.8c0-2-.4-4-1-5.6M16.1 13h3.8a8 8 0 0 1-4.8 5.6c.6-1.6 1-3.6 1-5.6Z',
    github: getSiIcon('github').path,
    discord: getSiIcon('discord').path,
    mail: 'M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Zm0 2 8 5 8-5',
  };
  const body = `
    ${cardFrame(pal, w, h)}
    <rect x="16" y="21" width="52" height="52" rx="14" fill="${isDark ? '#1A080D' : '#FFF0F2'}" stroke="${acc}" stroke-opacity="0.55"/>
    <g transform="translate(30, 35) scale(1.05)"><path d="${iconMap[lk.icon] || iconMap.globe}" fill="${acc}"/></g>
    <text class="disp" x="80" y="43" font-size="20" fill="${pal.text}">${esc(lk.label)}</text>
    <text x="80" y="68" font-size="15.5" font-weight="600" fill="${pal.muted}">${esc(lk.handle)}</text>
  `;
  return wrapSvg({ w, h, fontsCss, styles: '', body, title: `${lk.label} Link (${mode})` });
}

async function renderFooter(mode, pal) {
  const isDark = mode === 'dark';
  const w = 1280, h = 96;
  const fontsCss = await fontStyles('$ git push origin main Up-to-date', 'Up-to-date');

  let bars = '';
  for (let i = 0; i < 22; i++) {
    const col = i < 11 ? pal.accent : pal.accent2;
    const d = (i * 0.055).toFixed(2);
    bars += `<rect class="fbar" x="${400 + i * 26}" y="39" width="18" height="18" rx="4" fill="${col}" style="--d:${d}s"/>`;
  }
  const styles = `
    @keyframes barFill {
      0%, 84%, 100% { opacity: 1; }
      5% { opacity: 0.6; }
      24% { opacity: 1; }
    }
    .fbar { animation: barFill 12s ease-out var(--d) infinite; }
  `;
  const body = `
    ${cardFrame(pal, w, h)}
    <rect x="28" y="25" width="346" height="46" rx="12" fill="${isDark ? '#17080C' : '#FFF0F2'}" stroke="${pal.border}"/>
    <text x="48" y="54" font-size="17" font-weight="700" fill="${pal.accent}">$ git push origin main</text>
    ${bars}
    <text x="1248" y="54" text-anchor="end" font-size="17" font-weight="700" fill="${pal.accent2}">✓ Up-to-date</text>
  `;
  return wrapSvg({ w, h, fontsCss, styles, body, title: `Footer git push (${mode})` });
}

function pic(name, widthAttr, alt) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg"><img alt="${esc(alt)}" src="profile/cards/${name}-light.svg" width="${widthAttr}"></picture>`;
}

const telemetry = fs.existsSync(DATA_PATH)
  ? JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'))
  : buildSampleData();

const avatarDataUri = await computeAvatarDataUri();

for (const mode of ['dark', 'light']) {
  const pal = CFG.palette[mode];
  const writes = [
    [`header-${mode}.svg`, await renderHeader(mode, pal, avatarDataUri)],
    [`platforms-${mode}.svg`, await renderPlatforms(mode, pal)],
    [`about-${mode}.svg`, await renderAbout(mode, pal)],
    [`stack-${mode}.svg`, await renderStack(mode, pal)],
    [`stats-${mode}.svg`, await renderStats(mode, pal, telemetry)],
    [`languages-${mode}.svg`, await renderLanguages(mode, pal, telemetry)],
    [`streak-${mode}.svg`, await renderStreak(mode, pal, telemetry)],
    [`projects-head-${mode}.svg`, await renderProjectsHead(mode, pal)],
    [`footer-${mode}.svg`, await renderFooter(mode, pal)],
  ];
  for (let i = 0; i < CFG.projects.length; i++) {
    writes.push([`project-${i}-${mode}.svg`, await renderProjectCard(mode, pal, CFG.projects[i], i)]);
  }
  for (let i = 0; i < CFG.links.length; i++) {
    writes.push([`link-${i}-${mode}.svg`, await renderLinkCard(mode, pal, CFG.links[i], i)]);
  }
  for (const [fn, svg] of writes) {
    if (!svg.startsWith('<svg') || !svg.trim().endsWith('</svg>') || svg.includes('<script')) {
      throw new Error(`Invalid SVG output in ${fn}`);
    }
    fs.writeFileSync(path.join(CARDS_DIR, fn), svg, 'utf8');
  }
}

const readme = `<!-- Auto-generated by profile/render.mjs — edit profile/config.json only -->
<p align="center">
${pic('header', '100%', `${CFG.displayName} — Crimson Noir Profile Header`)}
</p>

<p align="center">
${pic('platforms', '100%', 'Cross-Platform Engineering Pillars: Desktop, Web 3D, Discord SDK, Cloud Security')}
</p>

<p align="center">
${pic('about', '100%', 'Recent Engineering Log (git log --graph)')}
</p>

<p align="center">
${pic('stack', '100%', 'Tech Stack 16 Matrix Tiles')}
</p>

<p align="center">
${pic('stats', '49%', 'GitHub Telemetry Towers')}&nbsp;${pic('languages', '49%', 'Language Distribution 10x10 Grid')}
</p>

<p align="center">
${pic('streak', '100%', 'Annual Contribution Heatmap & Streaks')}
</p>

<p align="center">
${pic('projects-head', '100%', 'Featured Architecture & Repositories')}
</p>

<p align="center">
<a href="${esc(CFG.projects[0].url)}">${pic('project-0', '49%', CFG.projects[0].name)}</a>&nbsp;<a href="${esc(CFG.projects[1].url)}">${pic('project-1', '49%', CFG.projects[1].name)}</a>
</p>

<p align="center">
<a href="${esc(CFG.projects[2].url)}">${pic('project-2', '49%', CFG.projects[2].name)}</a>&nbsp;<a href="${esc(CFG.projects[3].url)}">${pic('project-3', '49%', CFG.projects[3].name)}</a>
</p>

<p align="center">
${CFG.links.map((lk, i) => `<a href="${esc(lk.url)}">${pic(`link-${i}`, '23.5%', `${lk.label} (${lk.handle})`)}</a>`).join('&nbsp;')}
</p>

<p align="center">
${pic('footer', '100%', 'git push origin main — Everything up-to-date')}
</p>
`;

fs.writeFileSync(path.join(ROOT, 'README.md'), readme, 'utf8');
console.log(`Rendered ${fs.readdirSync(CARDS_DIR).length} SVG cards and README.md cleanly.`);
