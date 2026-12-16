import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const config = JSON.parse(await fs.readFile(path.join(root, 'profile/config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('GITHUB_TOKEN not set. Skipping fetch (no error).');
  process.exit(0);
}

const query = `
query($login: String!) {
  user(login: $login) {
    name
    login
    followers { totalCount }
    repositories(privacy: PUBLIC, isFork: false, ownerAffiliations: OWNER, first: 100, orderBy: {field: UPDATED_AT, direction: DESC}) {
      totalCount
      nodes {
        name
        stargazerCount
        forkCount
        primaryLanguage { name color }
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges { size node { name color } }
        }
      }
    }
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            color
            weekday
          }
        }
      }
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      restrictedContributionsCount
    }
    pullRequests { totalCount }
    issues { totalCount }
  }
}
`;

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    'Authorization': `bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'profile-cards'
  },
  body: JSON.stringify({ query, variables: { login: config.username } })
});

if (!res.ok) {
  const text = await res.text();
  throw new Error(`GitHub API error ${res.status}: ${text}`);
}

const json = await res.json();
if (json.errors) {
  throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
}

const user = json.data.user;
const repos = user.repositories.nodes || [];
const stars = repos.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);

// Aggregate language sizes
const langMap = new Map();
for (const repo of repos) {
  for (const edge of (repo.languages?.edges || [])) {
    const name = edge.node?.name;
    if (!name) continue;
    const prev = langMap.get(name) || { name, color: edge.node?.color || '#999999', size: 0 };
    prev.size += edge.size || 0;
    if (edge.node?.color) prev.color = edge.node.color;
    langMap.set(name, prev);
  }
}
const languages = [...langMap.values()].sort((a, b) => b.size - a.size);
const langTotal = languages.reduce((s, l) => s + l.size, 0);
const languagesPct = languages.map(l => ({
  name: l.name,
  color: l.color,
  size: l.size,
  percent: langTotal ? (l.size / langTotal) * 100 : 0
}));

const calendar = user.contributionsCollection.contributionCalendar;
const days = calendar.weeks.flatMap(w => w.contributionDays);

// compute streaks
let currentStreak = 0;
let longestStreak = 0;
let longestStart = null;
let longestEnd = null;
let tempStreak = 0;
let tempStart = null;
let prevDate = null;

const today = new Date();
today.setUTCHours(0,0,0,0);
const toISO = (d) => d.toISOString().slice(0,10);
const todayISO = toISO(today);
const yesterday = new Date(today); yesterday.setUTCDate(yesterday.getUTCDate()-1);
const yesterdayISO = toISO(yesterday);

// longest streak
for (const day of days) {
  if (day.contributionCount > 0) {
    if (tempStreak === 0) tempStart = day.date;
    tempStreak++;
    if (tempStreak > longestStreak) {
      longestStreak = tempStreak;
      longestStart = tempStart;
      longestEnd = day.date;
    }
  } else {
    tempStreak = 0;
    tempStart = null;
  }
}

// current streak (ending today or yesterday)
const dayMap = new Map(days.map(d => [d.date, d.contributionCount]));
let cursor = dayMap.has(todayISO) && dayMap.get(todayISO) > 0 ? new Date(today) : (dayMap.has(yesterdayISO) && dayMap.get(yesterdayISO) > 0 ? new Date(yesterday) : null);
if (cursor) {
  while (true) {
    const iso = toISO(cursor);
    if ((dayMap.get(iso) || 0) > 0) {
      currentStreak++;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    } else break;
  }
}

const out = {
  fetchedAt: new Date().toISOString(),
  user: {
    login: user.login,
    name: user.name,
    followers: user.followers.totalCount,
    publicRepos: user.repositories.totalCount,
    pullRequests: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars
  },
  contributions: {
    total: calendar.totalContributions,
    commits: user.contributionsCollection.totalCommitContributions,
    pullRequests: user.contributionsCollection.totalPullRequestContributions,
    issues: user.contributionsCollection.totalIssueContributions,
    restricted: user.contributionsCollection.restrictedContributionsCount,
    weeks: calendar.weeks,
    days
  },
  streak: {
    current: currentStreak,
    longest: longestStreak,
    longestStart,
    longestEnd
  },
  languages: languagesPct.slice(0, 12)
};

await fs.mkdir(path.join(root, 'profile/data'), { recursive: true });
await fs.writeFile(path.join(root, 'profile/data/github.json'), JSON.stringify(out, null, 2));
console.log(`Saved GitHub data for ${config.username} to profile/data/github.json`);
