  const fs = require("fs");
const path = require("path");
  const TOKEN = process.env.FOOTBALL_DATA_TOKEN;

async function main() {
  const res = await fetch("https://api.football-data.org/v4/competitions/PL/matches", {
    headers: { "X-Auth-Token": TOKEN },
  });
  if (!res.ok) throw new Error("API error " + res.status);
  const data = await res.json();

  const finished = data.matches.filter(m => m.status === "FINISHED");
  const remaining = data.matches.filter(m => m.status !== "FINISHED");

  const teams = {};
function team(t) {
  if (!teams[t.id]) teams[t.id] = { id: t.id, name: t.name, gf: 0, ga: 0, played: 0, pts: 0, gd: 0 };
  return teams[t.id];
}

let totalGoals = 0;
for (const m of finished) {
  const h = team(m.homeTeam);
  const a = team(m.awayTeam);
  const hg = m.score.fullTime.home;
  const ag = m.score.fullTime.away;
  h.gf += hg; h.ga += ag; h.played++;
  a.gf += ag; a.ga += hg; a.played++;
  totalGoals += hg + ag;
  h.gd += hg - ag; a.gd += ag - hg;
if (hg > ag) h.pts += 3;
else if (hg < ag) a.pts += 3;
else { h.pts++; a.pts++; }
}
const avg = totalGoals / (finished.length * 2); // average goals per team per game

const PRIOR = 5;
for (const t of Object.values(teams)) {
  t.attack  = (t.gf + PRIOR * avg) / ((t.played + PRIOR) * avg);
  t.defence = (t.ga + PRIOR * avg) / ((t.played + PRIOR) * avg);
}

const CL_SPOTS = JSON.parse(
  fs.readFileSync(path.join(__dirname, "..", "data", "config.json"))
).clSpots;
const EUROPE_SPOTS = 6;
const RELEGATION_SPOTS = 3;
const HOME_ADV = 1.1;
const SIMS = 10000;

function poisson(lambda) {
  const L = Math.exp(-lambda);
  let k = 0, p = 1;
  do { k++; p *= Math.random(); } while (p > L);
  return k - 1;
}

const ids = Object.keys(teams);
const counts = {};
ids.forEach(id => counts[id] = { title: 0, cl: 0, europe: 0, relegated: 0 });

for (let s = 0; s < SIMS; s++) {
  const sim = {};
  ids.forEach(id => sim[id] = { id, pts: teams[id].pts, gd: teams[id].gd });

  for (const m of remaining) {
    const h = teams[m.homeTeam.id];
    const a = teams[m.awayTeam.id];
    const hg = poisson(avg * h.attack * a.defence * HOME_ADV);
    const ag = poisson(avg * a.attack * h.defence / HOME_ADV);
    sim[h.id].gd += hg - ag; sim[a.id].gd += ag - hg;
    if (hg > ag) sim[h.id].pts += 3;
    else if (hg < ag) sim[a.id].pts += 3;
    else { sim[h.id].pts++; sim[a.id].pts++; }
  }

  const order = Object.values(sim).sort((x, y) => y.pts - x.pts || y.gd - x.gd);
  order.forEach((t, i) => {
    if (i === 0) counts[t.id].title++;
    if (i < CL_SPOTS) counts[t.id].cl++;
    if (i < EUROPE_SPOTS) counts[t.id].europe++;
    if (i >= order.length - RELEGATION_SPOTS) counts[t.id].relegated++;
  });
}

const pct = n => Math.round((n / SIMS) * 1000) / 10;
const results = ids.map(id => ({
  id: Number(id),
  club: teams[id].name,
  title: pct(counts[id].title),
  championsLeague: pct(counts[id].cl),
  europe: pct(counts[id].europe),
  relegation: pct(counts[id].relegated),
})).sort((x, y) => y.title - x.title);

fs.writeFileSync(
  path.join(__dirname, "..", "data", "season-predictions.json"),
  JSON.stringify(results, null, 2)
);
results.forEach(r => console.log(r.club, r.title + "%", r.europe + "%", r.relegation + "%"));
}

main();