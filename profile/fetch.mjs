import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(await fs.readFile(path.join(root, 'profile/config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('GITHUB_TOKEN is not set. Skipping fetch; render will use sample data.');
  process.exit(0);
}

const query = `
query($login: String!) {
  user(login: $login) {
    name
    login
    followers { totalCount }
    repositories(
      privacy: PUBLIC
      isFork: false
      ownerAffiliations: OWNER
      first: 100
      orderBy: { field: UPDATED_AT, direction: DESC }
    ) {
      totalCount
      nodes {
        name
        stargazerCount
        primaryLanguage { name color }
        languages(first: 20, orderBy: { field: SIZE, direction: DESC }) {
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
          }
        }
      }
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
    }
    pullRequests { totalCount }
    issues { totalCount }
  }
}
`;

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    Authorization: `bearer ${token}`,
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
if (json.errors?.length) {
  throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
}
if (!json.data?.user) {
  throw new Error(`GitHub user "${config.username}" was not found.`);
}

const user = json.data.user;
const repos = user.repositories.nodes || [];
const stars = repos.reduce((sum, repo) => sum + (repo.stargazerCount || 0), 0);

const languageMap = new Map();
for (const repo of repos) {
  for (const edge of repo.languages?.edges || []) {
    const name = edge.node?.name;
    if (!name) continue;
    const current = languageMap.get(name) || {
      name,
      color: edge.node?.color || '#999999',
      size: 0
    };
    current.size += edge.size || 0;
    if (edge.node?.color) current.color = edge.node.color;
    languageMap.set(name, current);
  }
}

const languageSizes = [...languageMap.values()].sort((a, b) => b.size - a.size);
const languageTotal = languageSizes.reduce((sum, language) => sum + language.size, 0);
const languages = languageSizes.map((language) => ({
  ...language,
  percent: languageTotal ? (language.size / languageTotal) * 100 : 0
}));

const calendar = user.contributionsCollection.contributionCalendar;
const days = calendar.weeks.flatMap((week) => week.contributionDays || []);

const isoDay = (date) => date.toISOString().slice(0, 10);
const utcDate = (iso) => new Date(`${iso}T00:00:00Z`);

const today = new Date();
today.setUTCHours(0, 0, 0, 0);
const todayISO = isoDay(today);
const yesterday = new Date(today);
yesterday.setUTCDate(yesterday.getUTCDate() - 1);
const yesterdayISO = isoDay(yesterday);

const countByDate = new Map(days.map((day) => [day.date, day.contributionCount || 0]));

let longest = 0;
let longestStart = null;
let longestEnd = null;
let run = 0;
let runStart = null;

for (const day of days) {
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
let currentEnd = null;
let cursor = null;

if ((countByDate.get(todayISO) || 0) > 0) {
  cursor = utcDate(todayISO);
  currentEnd = todayISO;
} else if ((countByDate.get(yesterdayISO) || 0) > 0) {
  cursor = utcDate(yesterdayISO);
  currentEnd = yesterdayISO;
}

let currentStart = null;
while (cursor) {
  const iso = isoDay(cursor);
  if ((countByDate.get(iso) || 0) > 0) {
    current += 1;
    currentStart = iso;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  } else {
    break;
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
    weeks: calendar.weeks
  },
  streak: {
    current,
    currentStart,
    currentEnd,
    longest,
    longestStart,
    longestEnd
  },
  languages
};

const outFile = path.join(root, 'profile/data/github.json');
await fs.mkdir(path.dirname(outFile), { recursive: true });
await fs.writeFile(outFile, JSON.stringify(out, null, 2));
console.log(`Saved GitHub data for ${config.username} to profile/data/github.json`);
