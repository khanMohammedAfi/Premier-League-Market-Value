// last-season.js
// Rebuilds last season's table as it stood after a given matchday,
// so the current table can be compared with "the same point last season".

// matches: the list from data/last-season.json (same shape as club-fixtures.json)
// maxMatchday: only games up to and including this matchday are counted
function buildTableAt(matches, maxMatchday) {
  const rows = {};

  // Create a club's row the first time we see it
  function row(id, name) {
    if (!rows[id]) {
      rows[id] = { id, club: name, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 };
    }
    return rows[id];
  }

  matches
    .filter(m => m.status === "FINISHED" && m.matchday <= maxMatchday)
    .forEach(m => {
      const h = row(m.homeId, m.home);
      const a = row(m.awayId, m.away);

      h.played++; a.played++;
      h.gf += m.homeGoals; h.ga += m.awayGoals;
      a.gf += m.awayGoals; a.ga += m.homeGoals;

      if (m.homeGoals > m.awayGoals)      { h.won++;   a.lost++;  h.points += 3; }
      else if (m.homeGoals < m.awayGoals) { a.won++;   h.lost++;  a.points += 3; }
      else                                { h.drawn++; a.drawn++; h.points += 1; a.points += 1; }
    });

  // Premier League order: points, then goal difference, then goals scored
  return Object.values(rows)
    .map(r => ({ ...r, gd: r.gf - r.ga }))
    .sort((x, y) =>
      y.points - x.points ||
      y.gd - x.gd ||
      y.gf - x.gf ||
      x.club.localeCompare(y.club))
    .map((r, i) => ({ ...r, position: i + 1 }));
}

// The two extra <td> cells for one row of the current table.
// lastRow is that club's row from buildTableAt, or undefined (newly promoted / no data).
function lastSeasonCells(club, lastRow) {
  if (!lastRow) return `<td class="ls-none">\u2013</td><td class="ls-none">\u2013</td>`;

  const moved = lastRow.position - club.position;   // positive = climbed since last season
  const arrow = moved > 0 ? `<span class="ls-up">\u25B2${moved}</span>`
              : moved < 0 ? `<span class="ls-down">\u25BC${-moved}</span>`
              :             `<span class="ls-same">\u2013</span>`;

  const ptsDiff = club.points - lastRow.points;
  const ptsText = (ptsDiff > 0 ? "+" : "") + ptsDiff;

    return `<td>${lastRow.position} ${arrow}<span class="ls-pts-inline">${lastRow.points} <small>(${ptsText})</small></span></td><td>${lastRow.points} <small>(${ptsText})</small></td>`;
}

// Lets the test below run in Node; the browser ignores this
if (typeof module !== "undefined") module.exports = { buildTableAt, lastSeasonCells };

 