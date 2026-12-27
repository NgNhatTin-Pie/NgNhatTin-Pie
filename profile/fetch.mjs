import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CFG_PATH = path.join(ROOT, 'profile', 'config.json');
const OUT_PATH = path.join(ROOT, 'profile', 'data', 'github.json');

const config = JSON.parse(fs.readFileSync(CFG_PATH, 'utf8'));
const token = String(process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '').trim();

if (!token) {
  console.log('GITHUB_TOKEN is not set — skipping live GitHub GraphQL fetch (render.mjs will use cached data or sample snapshot).');
  process.exit(0);
}

const QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    name
    followers { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: STARGAZERS, direction: DESC }) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node { name color }
          }
        }
      }
    }
  }
}
`;

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'NgNhatTin-Pie-Profile-Builder/1.0',
  },
  body: JSON.stringify({ query: QUERY, variables: { login: config.username } }),
});

if (!res.ok) {
  throw new Error(`GitHub GraphQL HTTP ${res.status}: ${await res.text()}`);
}
const payload = await res.json();
if (payload.errors?.length) {
  throw new Error(`GitHub GraphQL errors: ${JSON.stringify(payload.errors)}`);
}

const user = payload.data?.user;
if (!user) throw new Error(`User not found: ${config.username}`);

const cal = user.contributionsCollection.contributionCalendar;
const days = [];
for (const w of cal.weeks) {
  for (const d of w.contributionDays) days.push(d);
}

let longest = 0, longestStart = '', longestEnd = '';
let cur = 0, curStart = '', curEnd = '';
let run = 0, runStart = '';
for (const d of days) {
  if (d.contributionCount > 0) {
    if (run === 0) runStart = d.date;
    run += 1;
    if (run >= longest) {
      longest = run;
      longestStart = runStart;
      longestEnd = d.date;
    }
  } else {
    run = 0;
  }
}

// Current streak (include today or yesterday as active tail)
let idx = days.length - 1;
if (idx >= 0 && days[idx].contributionCount === 0 && idx > 0 && days[idx - 1].contributionCount > 0) {
  idx -= 1;
}
while (idx >= 0 && days[idx].contributionCount > 0) {
  if (cur === 0) curEnd = days[idx].date;
  curStart = days[idx].date;
  cur += 1;
  idx -= 1;
}

const langTotals = new Map();
let stars = 0;
for (const repo of user.repositories.nodes || []) {
  stars += Number(repo.stargazerCount || 0);
  for (const edge of repo.languages?.edges || []) {
    const k = edge.node.name;
    const prev = langTotals.get(k) || { name: k, color: edge.node.color || '#38BDF8', bytes: 0 };
    prev.bytes += Number(edge.size || 0);
    langTotals.set(k, prev);
  }
}
const sortedLangs = [...langTotals.values()].sort((a, b) => b.bytes - a.bytes);
const totalBytes = sortedLangs.reduce((s, l) => s + l.bytes, 0) || 1;
const languages = sortedLangs.slice(0, 7).map((l) => ({
  name: l.name,
  color: l.color,
  bytes: l.bytes,
  pct: Math.round((l.bytes / totalBytes) * 1000) / 10,
}));

const out = {
  fetchedAt: new Date().toISOString(),
  sample: false,
  login: user.login,
  followers: user.followers.totalCount,
  stats: {
    commits: Number(user.contributionsCollection.totalCommitContributions || 0) + Number(user.contributionsCollection.restrictedContributionsCount || 0),
    prs: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars,
    repos: user.repositories.totalCount,
  },
  streak: {
    total: cal.totalContributions,
    current: cur,
    currentRange: cur > 0 ? `${curStart} → ${curEnd}` : 'Inactive',
    longest,
    longestRange: longest > 0 ? `${longestStart} → ${longestEnd}` : '—',
  },
  weeks: cal.weeks.slice(-52),
  languages,
};

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2), 'utf8');
console.log(`Saved live GitHub telemetry to ${OUT_PATH} (${out.streak.total} contributions, ${languages.length} languages).`);
