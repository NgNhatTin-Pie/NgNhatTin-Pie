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

async function computeAvatarMatrix() {
  const avPath = path.join(ROOT, CFG.avatar.file);
  const meta = await sharp(avPath).metadata();
  const w = meta.width || 1000;
  const h = meta.height || 1000;
  const cropSize = Math.round(Math.min(w, h) * (CFG.avatar.crop?.sizePct || 0.32));
  const left = Math.max(0, Math.min(w - cropSize, Math.round(w * (CFG.avatar.crop?.leftPct || 0.34))));
  const top = Math.max(0, Math.min(h - cropSize, Math.round(h * (CFG.avatar.crop?.topPct || 0.10))));

  const { data } = await sharp(avPath)
    .extract({ left, top, width: cropSize, height: cropSize })
    .resize(40, 40, { fit: 'cover' })
    .greyscale()
    .normalize()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const grid = [];
  for (let y = 0; y < 40; y++) {
    const row = [];
    for (let x = 0; x < 40; x++) {
      const lum = data[y * 40 + x] / 255;
      const dx = (x - 19.5) / 19.5;
      const dy = (y - 19.5) / 19.5;
      const rad = Math.hypot(dx, dy);
      if (rad > 1.02) {
        row.push(-1);
        continue;
      }
      // Circular portrait soft edge mask + keep facial contours vivid
      if (rad > 0.88 && lum < 0.32) {
        row.push(-1);
        continue;
      }
      const bin = Math.max(0, Math.min(6, Math.round(lum * 6)));
      row.push(bin);
    }
    grid.push(row);
  }
  return grid;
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

// 1. HEADER CARD (1280x420): 40x40 portrait + 5x7 matrix name + telemetry badge
async function renderHeader(mode, pal, avatarGrid) {
  const isDark = mode === 'dark';
  const w = 1280, h = 420;
  const textBag = CFG.displayName + CFG.shortName + CFG.role + CFG.location + CFG.tagline + CFG.username + 'PIENOIR CORE ONLINE';
  const fontsCss = await fontStyles(textBag, textBag);

  // Left: 40x40 face portrait matrix
  const avX = 48, avY = 46, cell = 7.2, step = 8.1;
  let faceSquares = '';
  const shades = isDark ? pal.shades : [...pal.shades].reverse();
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const b = avatarGrid[y][x];
      if (b < 0) continue;
      const delay = ((x + y) * 0.022).toFixed(2);
      const col = shades[b];
      faceSquares += `<rect class="px" x="${(avX + x * step).toFixed(1)}" y="${(avY + y * step).toFixed(1)}" width="${cell}" height="${cell}" rx="2" fill="${col}" style="--d:${delay}s"/>`;
    }
  }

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
  const mxX = 432, mxY = 78, mCell = 13.5, mStep = 16;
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
        const fillCol = useAccent2 ? pal.accent2 : pal.accent;
        nameMatrix += `<rect class="m-on" x="${px}" y="${py}" width="${mCell}" height="${mCell}" rx="4" fill="${fillCol}" style="--d:${d}s"/>`;
      } else if (rng() > 0.35) {
        const bgCol = isDark ? pal.shades[0] : '#E2ECFA';
        nameMatrix += `<rect class="m-bg" x="${px}" y="${py}" width="${mCell}" height="${mCell}" rx="4" fill="${bgCol}"/>`;
      }
    }
  }

  const styles = `
    @keyframes pxBuild {
      0%, 82%, 100% { opacity: 1; transform: scale(1); }
      4% { opacity: 0.14; transform: scale(0.72); }
      18% { opacity: 1; transform: scale(1.06); }
      24% { opacity: 1; transform: scale(1); }
    }
    @keyframes mLetter {
      0%, 85%, 100% { opacity: 1; filter: saturate(1); }
      3% { opacity: 0.18; }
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
      50% { opacity: 0.35; }
    }
    .px { transform-box: fill-box; transform-origin: center; animation: pxBuild 12s ease-in-out var(--d) infinite; }
    .m-on { animation: mLetter 12s ease-in-out var(--d) infinite; }
    .beam { animation: beamSweep 12s ease-in-out infinite; }
    .live-dot { animation: pulseDot 2.2s ease-in-out infinite; }
  `;

  const body = `
    ${cardFrame(pal, w, h, `
      <clipPath id="nameClip"><rect x="426" y="70" width="790" height="140" rx="8"/></clipPath>
      <linearGradient id="beamG" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#fff" stop-opacity="0"/>
        <stop offset="50%" stop-color="#fff" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="#fff" stop-opacity="0"/>
      </linearGradient>
    `)}
    <!-- Telemetry Corner Brackets around Avatar Matrix -->
    <path d="M36 62V36H62M368 36H384V62M36 364V386H62M368 386H384V364" fill="none" stroke="url(#cyber)" stroke-width="2.5" stroke-linecap="round"/>
    ${faceSquares}

    <!-- Status Pill -->
    <rect x="436" y="34" width="248" height="28" rx="14" fill="${isDark ? '#0D172B' : '#EDF4FF'}" stroke="${pal.border}"/>
    <circle class="live-dot" cx="454" cy="48" r="4.5" fill="${pal.accent}"/>
    <text x="468" y="52.5" font-size="11.5" font-weight="700" fill="${pal.text}" letter-spacing="0.08em">PIENOIR · @${esc(CFG.username.toUpperCase())}</text>

    <rect x="700" y="34" width="188" height="28" rx="14" fill="${isDark ? '#15122A' : '#F3EDFF'}" stroke="${pal.accent2}" stroke-opacity="0.45"/>
    <text x="716" y="52.5" font-size="11" font-weight="700" fill="${pal.accent2}">WIN64 · WEB · DISCORD</text>

    <!-- 5x7 Pixel Matrix Name + Beam Sweep -->
    ${nameMatrix}
    <g clip-path="url(#nameClip)">
      <rect class="beam" x="430" y="72" width="180" height="150" fill="url(#beamG)" transform="skewX(-18)"/>
    </g>

    <!-- Display Name + Role + Location -->
    <text class="disp" x="436" y="246" font-size="19.5" fill="${pal.text}">${esc(CFG.displayName)} — ${esc(CFG.role)}</text>
    <text x="436" y="280" font-size="15" fill="${pal.muted}">${esc(CFG.tagline)}</text>

    <!-- Bottom Pill Badges -->
    <rect x="436" y="322" width="268" height="36" rx="10" fill="${isDark ? '#0D172B' : '#EEF4FF'}" stroke="${pal.border}"/>
    <circle cx="456" cy="340" r="5" fill="${pal.accent}"/>
    <text x="470" y="345" font-size="13" font-weight="600" fill="${pal.text}">${esc(CFG.location)}</text>

    <rect x="718" y="322" width="218" height="36" rx="10" fill="${isDark ? '#0D172B' : '#EEF4FF'}" stroke="${pal.border}"/>
    <rect x="734" y="334" width="12" height="12" rx="3" fill="${pal.accent2}"/>
    <text x="754" y="345" font-size="13" font-weight="600" fill="${pal.text}">pienoir.site</text>
  `;
  return wrapSvg({ w, h, fontsCss, styles, body, title: `${CFG.displayName} Header Card (${mode})` });
}

// 2. CROSS-PLATFORM BENTO SHOWCASE (1280x220)
async function renderPlatforms(mode, pal) {
  const isDark = mode === 'dark';
  const w = 1280, h = 216;
  const textBag = CFG.platforms.map((p) => p.title + p.sub + p.badge).join('') + 'CROSS-PLATFORM ENGINEERING MATRIX';
  const fontsCss = await fontStyles(textBag, textBag);

  const tiles = CFG.platforms.map((p, i) => {
    const x = 28 + i * 310;
    const ico = getSiIcon(p.icon);
    const delay = (i * 0.14).toFixed(2);
    const acc = i % 2 === 0 ? pal.accent : pal.accent2;
    return `
      <g class="ptile" style="--d:${delay}s">
        <rect x="${x}" y="64" width="294" height="122" rx="14" fill="${isDark ? '#0B1324' : '#F8FAFF'}" stroke="${pal.border}" stroke-width="1.4"/>
        <rect x="${x + 16}" y="80" width="40" height="40" rx="10" fill="${isDark ? '#121E38' : '#EBF2FF'}" stroke="${acc}" stroke-opacity="0.5"/>
        <g transform="translate(${x + 24}, 88) scale(1)">
          <path d="${ico.path}" fill="${acc}"/>
        </g>
        <rect x="${x + 216}" y="84" width="60" height="22" rx="11" fill="${acc}" fill-opacity="0.16" stroke="${acc}" stroke-opacity="0.55"/>
        <text x="${x + 246}" y="99" text-anchor="middle" font-size="10.5" font-weight="700" fill="${acc}">${esc(p.badge)}</text>
        <text class="disp" x="${x + 16}" y="146" font-size="17" fill="${pal.text}">${esc(p.title)}</text>
        <text x="${x + 16}" y="170" font-size="12.5" fill="${pal.muted}">${esc(p.sub)}</text>
      </g>
    `;
  }).join('');

  const styles = `
    @keyframes tilePop {
      0%, 84%, 100% { opacity: 1; transform: translateY(0); }
      5% { opacity: 0.25; transform: translateY(6px); }
      20% { opacity: 1; transform: translateY(0); }
    }
    .ptile { animation: tilePop 12s cubic-bezier(0.22,1,0.36,1) var(--d) infinite; }
  `;
  const body = `
    ${cardFrame(pal, w, h)}
    <rect x="28" y="24" width="12" height="12" rx="3" fill="${pal.accent}"/>
    <rect x="44" y="24" width="12" height="12" rx="3" fill="${pal.accent2}"/>
    <text x="68" y="35" font-size="13" font-weight="700" letter-spacing="0.09em" fill="${pal.muted}">CROSS-PLATFORM ARCHITECTURE</text>
    <line x1="340" y1="30" x2="1250" y2="30" stroke="url(#cyber)" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="6 6"/>
    ${tiles}
  `;
  return wrapSvg({ w, h, fontsCss, styles, body, title: `Cross-Platform Architecture (${mode})` });
}

// 3. ABOUT GIT GRAPH CARD (1280x260)
async function renderAbout(mode, pal) {
  const isDark = mode === 'dark';
  const w = 1280, h = 256;
  const textBag = CFG.about.map((a) => a.msg + a.date + hashSeed(a.msg).toString(16)).join('') + 'git log --graph --oneline HEAD -> main';
  const fontsCss = await fontStyles(textBag, textBag);

  const rows = CFG.about.map((item, idx) => {
    const y = 78 + idx * 42;
    const sha = crypto.createHash('sha1').update(item.msg).digest('hex').slice(0, 7);
    const delay = (idx * 0.16).toFixed(2);
    const isHead = idx === 0;
    const dotCol = isHead ? pal.accent : (idx === 1 ? pal.accent2 : pal.gold);
    return `
      <g class="gline" style="--d:${delay}s">
        <circle cx="52" cy="${y}" r="${isHead ? 7 : 5.5}" fill="${dotCol}" stroke="${pal.bg}" stroke-width="2"/>
        <text x="78" y="${y + 4.5}" font-size="13.5" font-weight="700" fill="${pal.gold}">${sha}</text>
        ${isHead ? `<rect x="148" y="${y - 11}" width="116" height="22" rx="6" fill="${pal.accent}" fill-opacity="0.16" stroke="${pal.accent}"/><text x="206" y="${y + 4}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${pal.accent}">HEAD -&gt; main</text>` : ''}
        <text x="${isHead ? 280 : 148}" y="${y + 4.5}" font-size="14" fill="${pal.text}">${esc(item.msg)}</text>
        <text x="1248" y="${y + 4.5}" text-anchor="end" font-size="12.5" fill="${pal.muted}">${esc(item.date)}</text>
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
      5% { opacity: 0.15; transform: translateX(-8px); }
      22% { opacity: 1; transform: translateX(0); }
    }
    .gpath { stroke-dasharray: 180; animation: lineDraw 12s ease-out infinite; }
    .gline { animation: rowIn 12s ease-out var(--d) infinite; }
  `;
  const body = `
    ${cardFrame(pal, w, h)}
    <rect x="28" y="22" width="1224" height="30" rx="8" fill="${isDark ? '#0B1222' : '#EDF4FF'}" stroke="${pal.border}"/>
    <circle cx="46" cy="37" r="4.5" fill="#F43F5E"/><circle cx="62" cy="37" r="4.5" fill="#F59E0B"/><circle cx="78" cy="37" r="4.5" fill="#10B981"/>
    <text x="102" y="41.5" font-size="12" font-weight="700" fill="${pal.muted}">$ git log --graph --abbrev-commit --decorate</text>
    <line class="gpath" x1="52" y1="78" x2="52" y2="204" stroke="url(#cyber)" stroke-width="2.5"/>
    ${rows}
  `;
  return wrapSvg({ w, h, fontsCss, styles, body, title: `About Git Graph (${mode})` });
}

// 4. TECH STACK 8x2 TILES (1280x270)
async function renderStack(mode, pal) {
  const isDark = mode === 'dark';
  const w = 1280, h = 264;
  const textBag = CFG.stack.map((s) => s.name).join('') + 'ENGINEERING STACK';
  const fontsCss = await fontStyles(textBag, textBag);

  const tiles = CFG.stack.slice(0, 16).map((t, idx) => {
    const col = idx % 8;
    const row = Math.floor(idx / 8);
    const x = 28 + col * 154;
    const y = 62 + row * 92;
    const ico = getSiIcon(t.slug);
    const delay = (idx * 0.045).toFixed(2);
    const acc = idx % 2 === 0 ? pal.accent : pal.accent2;
    return `
      <g class="stile" style="--d:${delay}s">
        <rect x="${x}" y="${y}" width="142" height="80" rx="12" fill="${isDark ? '#0B1224' : '#F6FAFF'}" stroke="${pal.border}"/>
        <circle cx="${x + 128}" cy="${y + 14}" r="3" fill="${acc}"/>
        <g transform="translate(${x + 59}, ${y + 15}) scale(1.0)">
          <path d="${ico.path}" fill="${acc}"/>
        </g>
        <text x="${x + 71}" y="${y + 64}" text-anchor="middle" font-size="12" font-weight="600" fill="${pal.text}">${esc(t.name)}</text>
      </g>
    `;
  }).join('');

  const styles = `
    @keyframes flipTile {
      0%, 84%, 100% { opacity: 1; transform: scaleY(1); }
      4% { opacity: 0.12; transform: scaleY(0.2); }
      18% { opacity: 1; transform: scaleY(1); }
    }
    .stile { transform-box: fill-box; transform-origin: center; animation: flipTile 12s ease-in-out var(--d) infinite; }
  `;
  const body = `
    ${cardFrame(pal, w, h)}
    <text x="28" y="38" font-size="13" font-weight="700" letter-spacing="0.09em" fill="${pal.muted}">ENGINEERING STACK · 16 TOOLS</text>
    ${tiles}
  `;
  return wrapSvg({ w, h, fontsCss, styles, body, title: `Tech Stack Matrix (${mode})` });
}

// 5. STATS HALF-WIDTH TOWERS (630x310)
async function renderStats(mode, pal, telemetry) {
  const isDark = mode === 'dark';
  const w = 630, h = 310;
  const items = [
    { label: 'Commits', val: telemetry.stats.commits, col: pal.accent },
    { label: 'PRs', val: telemetry.stats.prs, col: pal.accent2 },
    { label: 'Issues', val: telemetry.stats.issues, col: '#38BDF8' },
    { label: 'Stars', val: telemetry.stats.stars, col: pal.gold },
    { label: 'Repos', val: telemetry.stats.repos, col: '#10B981' },
  ];
  const textBag = items.map((i) => i.label + String(i.val)).join('') + 'GITHUB TELEMETRY Sample data';
  const fontsCss = await fontStyles(textBag, textBag);

  const maxLog = Math.max(...items.map((i) => Math.log10(i.val + 2)));
  let colsSvg = '';
  items.forEach((it, idx) => {
    const cx = 74 + idx * 114;
    const blocks = Math.max(2, Math.min(11, Math.round((Math.log10(it.val + 2) / maxLog) * 11)));
    for (let b = 0; b < blocks; b++) {
      const by = 228 - b * 14;
      const delay = (idx * 0.08 + b * 0.035).toFixed(2);
      const fill = b === blocks - 1 ? it.col : (isDark ? pal.shades[Math.min(6, Math.max(1, b % 6 + 1))] : pal.shades[Math.min(6, Math.max(1, b % 6 + 1))]);
      colsSvg += `<rect class="blk" x="${cx}" y="${by}" width="54" height="10" rx="3" fill="${fill}" style="--d:${delay}s"/>`;
    }
    const topY = 228 - blocks * 14 - 8;
    colsSvg += `<text class="disp" x="${cx + 27}" y="${topY}" text-anchor="middle" font-size="16" fill="${pal.text}">${it.val}</text>`;
    colsSvg += `<text x="${cx + 27}" y="264" text-anchor="middle" font-size="12" fill="${pal.muted}">${it.label}</text>`;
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
    <text x="28" y="38" font-size="13" font-weight="700" letter-spacing="0.09em" fill="${pal.muted}">GITHUB TELEMETRY</text>
    ${telemetry.sample ? `<rect x="496" y="21" width="106" height="24" rx="12" fill="${isDark ? '#1A132B' : '#FEF3C7'}" stroke="${pal.gold}" stroke-opacity="0.5"/><text x="549" y="37" text-anchor="middle" font-size="10.5" font-weight="700" fill="${pal.gold}">Sample data</text>` : ''}
    ${colsSvg}
  `;
  return wrapSvg({ w, h, fontsCss, styles, body, title: `GitHub Telemetry (${mode})` });
}

// 6. LANGUAGES HALF-WIDTH 10x10 PERCENTAGE MATRIX (630x310)
async function renderLanguages(mode, pal, telemetry) {
  const isDark = mode === 'dark';
  const w = 630, h = 310;
  const langs = telemetry.languages.slice(0, 6);
  const textBag = langs.map((l) => l.name + l.pct + '%').join('') + 'LANGUAGES MATRIX Sample data';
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
    const x = 32 + c * 22;
    const y = 66 + r * 22;
    const d = (i * 0.014).toFixed(2);
    gridSvg += `<rect class="lpx" x="${x}" y="${y}" width="18" height="18" rx="4" fill="${cellColors[i]}" style="--d:${d}s"/>`;
  }

  const legend = langs.map((l, idx) => {
    const ly = 86 + idx * 34;
    return `
      <rect x="292" y="${ly - 11}" width="14" height="14" rx="4" fill="${l.color}"/>
      <text x="316" y="${ly}" font-size="13.5" font-weight="600" fill="${pal.text}">${esc(l.name)}</text>
      <text x="596" y="${ly}" text-anchor="end" font-size="13.5" font-weight="700" fill="${pal.muted}">${l.pct}%</text>
    `;
  }).join('');

  const styles = `
    @keyframes fillSq {
      0%, 84%, 100% { opacity: 1; transform: scale(1); }
      4% { opacity: 0.1; transform: scale(0.55); }
      20% { opacity: 1; transform: scale(1); }
    }
    .lpx { transform-box: fill-box; transform-origin: center; animation: fillSq 12s ease-out var(--d) infinite; }
  `;
  const body = `
    ${cardFrame(pal, w, h)}
    <text x="28" y="38" font-size="13" font-weight="700" letter-spacing="0.09em" fill="${pal.muted}">LANGUAGE DISTRIBUTION · 1% / BLOCK</text>
    ${telemetry.sample ? `<rect x="496" y="21" width="106" height="24" rx="12" fill="${isDark ? '#1A132B' : '#FEF3C7'}" stroke="${pal.gold}" stroke-opacity="0.5"/><text x="549" y="37" text-anchor="middle" font-size="10.5" font-weight="700" fill="${pal.gold}">Sample data</text>` : ''}
    ${gridSvg}
    ${legend}
  `;
  return wrapSvg({ w, h, fontsCss, styles, body, title: `Languages 10x10 Grid (${mode})` });
}

// 7. STREAK & ANNUAL MATRIX HEATMAP (1280x270)
async function renderStreak(mode, pal, telemetry) {
  const isDark = mode === 'dark';
  const w = 1280, h = 264;
  const st = telemetry.streak;
  const textBag = `CONTRIBUTION STREAK MATRIX ${st.total} ${st.current} ${st.longest} ${st.currentRange} ${st.longestRange} Total Current Longest Sample data days`;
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
    <rect x="866" y="62" width="384" height="172" rx="14" fill="${isDark ? '#0B1224' : '#F6FAFF'}" stroke="${pal.border}"/>
    <text x="890" y="96" font-size="12" fill="${pal.muted}">TOTAL CONTRIBUTIONS</text>
    <text class="disp" x="1226" y="98" text-anchor="end" font-size="22" fill="${pal.accent}">${st.total}</text>
    <line x1="890" y1="114" x2="1226" y2="114" stroke="${pal.border}"/>
    <text x="890" y="142" font-size="12" fill="${pal.muted}">CURRENT STREAK (${esc(st.currentRange)})</text>
    <text class="disp" x="1226" y="144" text-anchor="end" font-size="20" fill="${pal.text}">${st.current}d</text>
    <line x1="890" y1="160" x2="1226" y2="160" stroke="${pal.border}"/>
    <text x="890" y="190" font-size="12" fill="${pal.muted}">LONGEST STREAK (${esc(st.longestRange)})</text>
    <text class="disp" x="1226" y="192" text-anchor="end" font-size="22" fill="${pal.accent2}">${st.longest}d</text>
  `;

  const styles = `
    @keyframes heatPulse {
      0%, 84%, 100% { opacity: 1; }
      5% { opacity: 0.12; }
      26% { opacity: 1; }
    }
    .hpx { animation: heatPulse 12s ease-in-out var(--d) infinite; }
  `;
  const body = `
    ${cardFrame(pal, w, h)}
    <text x="28" y="38" font-size="13" font-weight="700" letter-spacing="0.09em" fill="${pal.muted}">ANNUAL CONTRIBUTION HEATMAP</text>
    ${telemetry.sample ? `<rect x="1144" y="21" width="106" height="24" rx="12" fill="${isDark ? '#1A132B' : '#FEF3C7'}" stroke="${pal.gold}" stroke-opacity="0.5"/><text x="1197" y="37" text-anchor="middle" font-size="10.5" font-weight="700" fill="${pal.gold}">Sample data</text>` : ''}
    ${heatSvg}
    ${statsPanel}
  `;
  return wrapSvg({ w, h, fontsCss, styles, body, title: `Contribution Streak Heatmap (${mode})` });
}

// 8. PROJECTS SECTION HEADING + 4 PROJECT CARDS
async function renderProjectsHead(mode, pal) {
  const w = 1280, h = 72;
  const fontsCss = await fontStyles('FEATURED ARCHITECTURE & REPOSITORIES CLICK CARD TO OPEN', 'FEATURED ARCHITECTURE & REPOSITORIES');
  const body = `
    ${cardFrame(pal, w, h)}
    <rect x="28" y="28" width="14" height="14" rx="4" fill="${pal.accent}"/>
    <text class="disp" x="54" y="42" font-size="18" fill="${pal.text}">FEATURED ARCHITECTURE &amp; REPOSITORIES</text>
    <text x="1250" y="40" text-anchor="end" font-size="12" fill="${pal.muted}">CLICK CARD TO OPEN ↗</text>
  `;
  return wrapSvg({ w, h, fontsCss, styles: '', body, title: `Featured Projects Header (${mode})` });
}

async function renderProjectCard(mode, pal, proj, idx) {
  const isDark = mode === 'dark';
  const w = 630, h = 200;
  const textBag = proj.name + proj.desc + proj.lang + proj.tags.join('');
  const fontsCss = await fontStyles(textBag, textBag);
  const acc = idx % 2 === 0 ? pal.accent : pal.accent2;

  const tagsSvg = proj.tags.slice(0, 3).map((tg, ti) => {
    const tx = 28 + ti * 116;
    return `
      <rect x="${tx}" y="148" width="106" height="26" rx="8" fill="${isDark ? '#0E172B' : '#EDF4FF'}" stroke="${pal.border}"/>
      <text x="${tx + 53}" y="165" text-anchor="middle" font-size="11.5" font-weight="600" fill="${acc}">${esc(tg)}</text>
    `;
  }).join('');

  // Word-wrap desc safely in 2 lines
  const words = proj.desc.split(' ');
  let l1 = '', l2 = '';
  for (const wd of words) {
    if ((l1 + ' ' + wd).trim().length <= 54 && !l2) l1 = (l1 + ' ' + wd).trim();
    else l2 = (l2 + ' ' + wd).trim();
  }

  const styles = `
    @keyframes dotBlink { 0%,100% { opacity: 1; } 50% { opacity: 0.35; } }
    .pdot { animation: dotBlink 2.4s ease-in-out ${(idx * 0.4).toFixed(1)}s infinite; }
  `;
  const body = `
    ${cardFrame(pal, w, h)}
    <rect class="pdot" x="28" y="32" width="10" height="10" rx="3" fill="${acc}"/>
    <text class="disp" x="48" y="43" font-size="21" fill="${pal.text}">${esc(proj.name)}</text>
    <circle cx="520" cy="37" r="5" fill="${proj.langColor}"/>
    <text x="532" y="41" font-size="12.5" font-weight="600" fill="${pal.muted}">${esc(proj.lang)}</text>
    <text x="28" y="84" font-size="13.5" fill="${pal.muted}">${esc(l1)}</text>
    ${l2 ? `<text x="28" y="106" font-size="13.5" fill="${pal.muted}">${esc(l2.slice(0, 56))}</text>` : ''}
    ${tagsSvg}
  `;
  return wrapSvg({ w, h, fontsCss, styles, body, title: `${proj.name} Project Card (${mode})` });
}

// 9. LINKS (4 BUTTONS) & FOOTER CARD
async function renderLinkCard(mode, pal, lk, idx) {
  const isDark = mode === 'dark';
  const w = 296, h = 84;
  const textBag = lk.label + lk.handle;
  const fontsCss = await fontStyles(textBag, textBag);
  const acc = idx % 2 === 0 ? pal.accent : pal.accent2;
  const iconMap = {
    globe: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 0 1-2.5-15.6C8.5 7 8 9.4 8 12s.5 5 1.5 7.6ZM4.1 11h3.8c0-2 .4-4 1-5.6A8 8 0 0 0 4.1 11Zm3.8 2H4.1a8 8 0 0 0 4.8 5.6c-.6-1.6-1-3.6-1-5.6Zm4.1 7c1-2.6 1.5-5 1.5-7.6s-.5-5-1.5-7.6A8 8 0 0 1 19.9 11h-3.8c0-2-.4-4-1-5.6M16.1 13h3.8a8 8 0 0 1-4.8 5.6c.6-1.6 1-3.6 1-5.6Z',
    github: getSiIcon('github').path,
    discord: getSiIcon('discord').path,
    mail: 'M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Zm0 2 8 5 8-5',
  };
  const handleSize = lk.handle.length > 26 ? 9.6 : lk.handle.length > 18 ? 11 : 12;
  const body = `
    ${cardFrame(pal, w, h)}
    <rect x="14" y="18" width="46" height="46" rx="12" fill="${isDark ? '#0E172B' : '#EEF4FF'}" stroke="${acc}" stroke-opacity="0.5"/>
    <g transform="translate(25, 29)"><path d="${iconMap[lk.icon] || iconMap.globe}" fill="${acc}"/></g>
    <text class="disp" x="72" y="38" font-size="16" fill="${pal.text}">${esc(lk.label)}</text>
    <text x="72" y="59" font-size="${handleSize}" fill="${pal.muted}">${esc(lk.handle)}</text>
  `;
  return wrapSvg({ w, h, fontsCss, styles: '', body, title: `${lk.label} Link (${mode})` });
}

async function renderFooter(mode, pal) {
  const isDark = mode === 'dark';
  const w = 1280, h = 104;
  const fontsCss = await fontStyles('$ git push origin main Everything up-to-date pienoir.site', 'Everything up-to-date');

  let bars = '';
  for (let i = 0; i < 24; i++) {
    const col = i < 12 ? pal.accent : pal.accent2;
    const d = (i * 0.055).toFixed(2);
    bars += `<rect class="fbar" x="${372 + i * 24}" y="42" width="18" height="18" rx="4" fill="${col}" style="--d:${d}s"/>`;
  }
  const styles = `
    @keyframes barFill {
      0%, 84%, 100% { opacity: 1; }
      5% { opacity: 0.14; }
      24% { opacity: 1; }
    }
    .fbar { animation: barFill 12s ease-out var(--d) infinite; }
  `;
  const body = `
    ${cardFrame(pal, w, h)}
    <rect x="28" y="30" width="320" height="42" rx="10" fill="${isDark ? '#0B1222' : '#EDF4FF'}" stroke="${pal.border}"/>
    <text x="48" y="56" font-size="14" font-weight="700" fill="${pal.accent}">$ git push origin main</text>
    ${bars}
    <text x="1250" y="56" text-anchor="end" font-size="14" font-weight="700" fill="${pal.accent2}">✓ Everything up-to-date</text>
  `;
  return wrapSvg({ w, h, fontsCss, styles, body, title: `Footer git push (${mode})` });
}

function pic(name, widthAttr, alt) {
  return `<picture>\n  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg">\n  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg">\n  <img alt="${esc(alt)}" src="profile/cards/${name}-light.svg" width="${widthAttr}">\n</picture>`;
}

const telemetry = fs.existsSync(DATA_PATH)
  ? JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'))
  : buildSampleData();

const avatarGrid = await computeAvatarMatrix();

for (const mode of ['dark', 'light']) {
  const pal = CFG.palette[mode];
  const writes = [
    [`header-${mode}.svg`, await renderHeader(mode, pal, avatarGrid)],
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
${pic('header', '100%', `${CFG.displayName} — Obsidian Cyan Violet Pixel Matrix Header`)}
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
