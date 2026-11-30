// Fetch and display Premier League table data
const tableBody = document.getElementById("table-body");
let CL_SPOTS = 4;

function zoneClass(position) {
  const zones = [
    { cls: "zone-ucl",  from: 1,            to: CL_SPOTS },
    { cls: "zone-uel",  from: CL_SPOTS + 1, to: CL_SPOTS + 1 },
    { cls: "zone-uecl", from: CL_SPOTS + 2, to: CL_SPOTS + 2 },
    { cls: "zone-rel",  from: 18,           to: 20 },
  ];
  const z = zones.find(z => position >= z.from && position <= z.to);
  return z ? z.cls : null;
}
fetch("data/config.json")
  .then(r => r.json())
  .then(cfg => {
    CL_SPOTS = cfg.clSpots;
    return Promise.all([
      fetch("data/table.json").then(r => r.json()),
      // optional: if the file is missing, the table still works
      fetch("data/last-season.json").then(r => r.json()).catch(() => null)
    ]);
  })
  .then(([clubs, last]) => {
    tableData = clubs;

    // Which matchday are we on? Use the club that has played the most games.
     const lastByClub = {};
    if (last) {
      // Build last season's table once per distinct games-played count (e.g. 11 and 12),
      // then give each club the row from the table at its own count.
      const tables = {};
      clubs.forEach(club => {
        if (!tables[club.played]) tables[club.played] = buildTableAt(last.matches, club.played);
        const row = tables[club.played].find(r => r.id === club.id);
        if (row) lastByClub[club.id] = row;
      });
    }

    clubs.forEach(club => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${club.position}</td>
        <td>${club.crest && club.crest.startsWith("https://") ? `<img class="team-crest" src="${club.crest}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}${club.club}</td>
        <td>${club.played}</td>
        <td>${club.won}</td>
        <td>${club.drawn}</td>
        <td>${club.lost}</td>
        <td>${club.gd}</td>
        <td>${club.points}</td>
        ${lastSeasonCells(club, lastByClub[club.id])}
      `;
      row.classList.add("club-row");
      const zone = zoneClass(club.position);
      if (zone) row.classList.add(zone);
      row.addEventListener("click", () => showClubFixtures(club.id, club.club));
      tableBody.appendChild(row);
    });
  })
  .catch(error => console.error("Could not load table data:", error));



  //Market value of players
  

  const playersBody = document.getElementById("players-body");
const valueHeader = document.getElementById("value-header");

const euro = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0
});

let playersData = [];
let descending = true;
let playerNews = {};
let tableData = [];



// Simple silhouette, used when a player has no photo or the photo fails to load
const PLACEHOLDER_PHOTO = "data:image/svg+xml;utf8," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
  '<rect width="100" height="100" fill="#3b2447"/>' +
  '<circle cx="50" cy="38" r="18" fill="#8a7a96"/>' +
  '<path d="M14 100c0-24 16-38 36-38s36 14 36 38z" fill="#8a7a96"/></svg>'
);

function loadPhoto(player, img) {
  // If the photo link is broken, swap in the silhouette instead of a broken-image icon
  img.onerror = () => { img.onerror = null; img.src = PLACEHOLDER_PHOTO; };
  img.src = player.photo || PLACEHOLDER_PHOTO;
}

function renderPlayers(list) {
  playersBody.innerHTML = "";
  list.forEach(player => {
    const row = document.createElement("tr");
    row.innerHTML = `
     <td><img alt="${player.name}" class="player-photo" loading="lazy"></td>
      <td>${player.name}</td>
      <td>${player.club}</td>
      <td>${player.position}</td>
      <td>${player.age}</td>
            <td>${player.appearances ?? "-"}</td>
      <td>${player.goals ?? "-"}</td>
            <td>${player.value != null ? euro.format(player.value) : "-"}</td>
    `;
    playersBody.appendChild(row);{
        loadPhoto(player, row.querySelector(".player-photo"));
    }
        row.addEventListener("click", () => {
      showDashboard(player, row.querySelector(".player-photo").src);
    });
  });
}

// A player "has news" if at least one story mentions them
function hasNews(player) {
  return (playerNews[player.name] || []).length > 0;
}

// Draws the "In the News" table with only those players
function renderNewsTab() {
  const list = playersData.filter(p => hasNews(p) && matchesSearch(p))
  document.getElementById("news-empty").hidden = list.length > 0;
  renderPlayers(list);
}


// ---------- Search ----------
let searchQuery = "";

// lowercase + strip accents so "moises" finds "Moisés"
function plain(text) {
  return String(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function matchesSearch(player) {
  const q = plain(searchQuery.trim());
  return !q || plain(player.name).includes(q) || plain(player.club).includes(q);
}

// ---------- All Players tab, grouped by club ----------
function renderAllTab() {
  const container = document.getElementById("clubs-container");
  container.innerHTML = "";

  const matches = playersData.filter(matchesSearch);
  document.getElementById("all-empty").hidden = matches.length > 0;

  // Group into { "Arsenal": [players], "Chelsea": [players], ... }
  const byClub = {};
  matches.forEach(p => {
    if (!byClub[p.club]) byClub[p.club] = [];
    byClub[p.club].push(p);
  });

  Object.keys(byClub).sort().forEach(clubName => {
    const players = byClub[clubName];
    players.sort((a, b) => (b.value ?? -1) - (a.value ?? -1));

    const details = document.createElement("details");
    details.className = "club";
    details.open = searchQuery.trim() !== "";   // auto-open clubs while searching

    const crestUrl = players[0].crest;
    const crest = crestUrl && crestUrl.startsWith("https://")
      ? `<img class="team-crest" src="${crestUrl}" alt="" loading="lazy" referrerpolicy="no-referrer">`
      : "";

    const summary = document.createElement("summary");
    summary.innerHTML = `${crest}${clubName} <span class="club-count">(${players.length})</span>`;
    details.appendChild(summary);

    players.forEach(player => {
      const row = document.createElement("div");
      row.className = "club-player";
      row.innerHTML = `
        <img alt="${player.name}" class="player-photo" loading="lazy">
        <div class="cp-name">${player.name}<small>${player.position} · Age ${player.age}</small></div>
        <div class="cp-value">${player.value != null ? euro.format(player.value) : "-"}</div>
      `;
      loadPhoto(player, row.querySelector(".player-photo"));
      row.addEventListener("click", () => {
        showDashboard(player, row.querySelector(".player-photo").src);
      });
      details.appendChild(row);
    });

    container.appendChild(details);
  });
}

document.getElementById("player-search").addEventListener("input", e => {
  searchQuery = e.target.value;
  renderNewsTab();
  renderAllTab();
});


Promise.all([
  fetch("data/squads.json").then(r => r.json()),
  fetch("data/players.json").then(r => r.json()),
  fetch("data/news.json").then(r => r.json())
])
  .then(([squads, curated, newsData]) => {
    playerNews = newsData.playerNews || {};

    const byId = {};
    curated.forEach(p => { byId[p.apiId] = p; });

    playersData = squads.map(s => {
      const c = byId[s.apiId] || {};
      return {
        ...s,
        value: c.value ?? s.value ?? null,
        appearances: c.appearances ?? s.appearances ?? null,
        goals: c.goals ?? s.goals ?? null,
        assists: c.assists ?? s.assists ?? null
      };
    });

    playersData.sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
    renderNewsTab();
    renderAllTab();
    drawLeaders();
    drawAwards(); 
    drawValueWatch();
  })
  .catch(error => console.error("Could not load player data:", error));

valueHeader.addEventListener("click", () => {
   playersData.sort((a, b) => descending
    ? (b.value ?? -1) - (a.value ?? -1)
    : (a.value ?? Infinity) - (b.value ?? Infinity));
  descending = !descending;
    renderNewsTab();
});

function showDashboard(player, photoUrl) {
  document.getElementById("dash-name").textContent = player.name;

  const dashPhoto = document.getElementById("dash-photo");
  if (photoUrl) {
    dashPhoto.src = photoUrl;
  } else {
    dashPhoto.removeAttribute("src");
  }

  document.getElementById("dash-info").textContent =
    `${player.club} | ${player.position} | Age ${player.age} | ${euro.format(player.value)}`;
  const pr = predictions && predictions.players[player.apiId];
  const fairLine = pr
    ? `<li>Fair value estimate: ${euro.format(pr.fair)}${
        pr.label
          ? ` (${pr.label}, ${pr.diffPct > 0 ? "+" : ""}${pr.diffPct}%)`
          : " (not  rated)"
      }</li>`
    : "";
      const outlookLine = pr && pr.ageOutlook
      ? `<li>Age outlook: ${pr.ageOutlook === "Up" ? "↑" : pr.ageOutlook === "Down" ? "↓" : "→"} ${pr.ageOutlookPct > 0 ? "+" : ""}${pr.ageOutlookPct}% next year <span style="opacity:.6">(age effect only)</span></li>`
      : "";
      
  document.getElementById("dash-stats").innerHTML = `
          <li>Starts: ${player.appearances ?? "-"}</li>
    <li>Minutes: ${player.minutes ?? "-"}</li>
    <li>Goals: ${player.goals ?? "-"}</li>
    ${fairLine}
    ${outlookLine}

  `;

    const latest = document.getElementById("dash-latest");
  latest.innerHTML = "";
  const stories = playerNews[player.name] || [];

  if (stories.length === 0) {
    const none = document.createElement("li");
    none.textContent = "No recent headlines mention this player.";
    latest.appendChild(none);
  } else {
        stories.forEach(story => {
      if (!story.link.startsWith("https://")) return;

      const li = document.createElement("li");

      if (story.image && story.image.startsWith("https://")) {
        const img = document.createElement("img");
        img.src = story.image;
        img.alt = "";
        img.className = "news-thumb";
        img.loading = "lazy";
        img.referrerPolicy = "no-referrer";
        img.onerror = () => img.remove();
        li.appendChild(img);
      }

      const text = document.createElement("div");

      const link = document.createElement("a");
      link.href = story.link;
      link.textContent = story.title;
      link.target = "_blank";
      link.rel = "noopener";

      const source = document.createElement("span");
      source.textContent = story.source;

      text.appendChild(link);
      text.appendChild(source);
      li.appendChild(text);
      latest.appendChild(li);
    });
  }

  const dashboard = document.getElementById("player-dashboard");
  dashboard.hidden = false;
  dashboard.scrollIntoView({ behavior: "smooth" });
}

document.getElementById("close-dashboard").addEventListener("click", () => {
  document.getElementById("player-dashboard").hidden = true;
});

fetch("data/movers.json")
  .then(response => response.json())
  .then(movers => {
    const box = document.getElementById("market-movers");
    box.innerHTML = "";

    if (movers.summary) {
      const paragraph = document.createElement("p");
      paragraph.textContent = movers.summary;
      box.appendChild(paragraph);
    }

    // ---- Table moves ----
    const tableHeading = document.createElement("h3");
    tableHeading.textContent = "League table moves";
    box.appendChild(tableHeading);

       const list = document.createElement("ul");
    list.className = "movers-list";

    if (movers.moves && movers.moves.length) {
      movers.moves.forEach(m => {
        const li = document.createElement("li");

        const crest = crestImg(m.crest);   // you already have this function
        if (crest) li.appendChild(crest);

        const text = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = m.club + " moved from " + m.from + " to " + m.to;
        text.appendChild(title);

        if (m.reason) {
          const why = document.createElement("small");
          why.className = "reason";
          why.textContent = m.reason;
          text.appendChild(why);
        }

        li.appendChild(text);
        list.appendChild(li);
      });
    } else {
      // old movers.json without "moves": show the plain text lines
      movers.items.forEach(item => {
        const li = document.createElement("li");
        li.textContent = item;
        list.appendChild(li);
      });
    }
    box.appendChild(list);

    // ---- Player value moves ----
    const players = movers.players || { risers: [], fallers: [] };
    const money = n => "€" + (n / 1000000) + "M";

    function addValueList(title, arrow, entries) {
      const heading = document.createElement("h3");
      heading.textContent = title;
      box.appendChild(heading);

      const ul = document.createElement("ul");
      if (entries.length === 0) {
        const li = document.createElement("li");
        li.textContent = "No big value changes yet.";
        ul.appendChild(li);
      }
      entries.forEach(m => {
        const li = document.createElement("li");
        li.textContent = arrow + " " + m.name + " (" + m.club + "): " +
          money(m.before) + " → " + money(m.now) + " (" +
          (m.pct > 0 ? "+" : "") + m.pct + "%)";
        ul.appendChild(li);
      });
      box.appendChild(ul);
    }

    const days = players.windowDays || 0;
    const windowText = days > 0 ? " (last " + days + " days)" : "";
    addValueList("Value risers" + windowText, "▲", players.risers || []);
    addValueList("Value fallers" + windowText, "▼", players.fallers || []);

    const stamp = document.createElement("small");
    stamp.textContent = "Checked " + new Date(movers.updated).toLocaleString();
    box.appendChild(stamp);
  })
  .catch(error => console.error("Could not load market movers:", error));


  // Latest news
const newsList = document.getElementById("news-list");

fetch("data/news.json")
  .then(response => response.json())
  .then(data => {
    data.news.forEach(story => {
      if (!story.link.startsWith("https://")) return;

      const item = document.createElement("li");

      if (story.image && story.image.startsWith("https://")) {
        const img = document.createElement("img");
        img.src = story.image;
        img.alt = "";
        img.className = "news-thumb";
        img.loading = "lazy";
        img.referrerPolicy = "no-referrer";
        img.onerror = () => img.remove();
        item.appendChild(img);
      }

      const text = document.createElement("div");

      const link = document.createElement("a");
      link.href = story.link;
      link.textContent = story.title;
      link.target = "_blank";
      link.rel = "noopener";

      const source = document.createElement("span");
      source.textContent = story.source;

      text.appendChild(link);
      text.appendChild(source);
      item.appendChild(text);
      newsList.appendChild(item);
    });
  })
  .catch(error => console.error("Could not load news:", error));

  // Top scorers
// Look a scorer up in the squads so we can show their photo and stats
function findPlayer(name) {
  const n = plain(name);
  const exact = playersData.find(p => plain(p.name) === n);
  if (exact) return exact;
  const surname = n.split(" ").slice(-1)[0];
  const same = playersData.filter(p => plain(p.name).split(" ").slice(-1)[0] === surname);
  return same.length === 1 ? same[0] : null;
}

// One ranked row: [picture] name + small line ........ big number
function rankRow(imgEl, title, sub, stat) {
  const li = document.createElement("li");
  li.className = "rank-row";
  if (imgEl) li.appendChild(imgEl);

  const text = document.createElement("div");
  text.className = "rank-text";
  const name = document.createElement("div");
  name.textContent = title;
  const small = document.createElement("small");
  small.textContent = sub;
  text.appendChild(name);
  text.appendChild(small);

  const right = document.createElement("div");
  right.className = "rank-stat";
  right.textContent = stat;

  li.appendChild(text);
  li.appendChild(right);
  return li;
}

function fillLeaders(listId, period) {
  const list = document.getElementById(listId);
  list.innerHTML = "";

  if (!period.leaders || period.leaders.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = "Nothing yet since " + period.since + ", check back after more matches.";
    list.appendChild(empty);
    return;
  }

  period.leaders.slice(0, 5).forEach(p => {
    const found = findPlayer(p.name);
    const img = document.createElement("img");
    img.className = "player-photo";
    img.alt = "";
    loadPhoto(found || {}, img);

    const sub = found
      ? `${p.team} · Season: ${found.goals ?? "-"} goals, ${found.assists ?? "-"} assists`
      : p.team;
    list.appendChild(rankRow(img, p.name, sub, `${p.goals} ${p.goals === 1 ? "goal" : "goals"}`));
  });
}

// Needs both the leaders file and the squads, whichever arrives last draws the lists
let leadersData = null;
function drawLeaders() {
  if (!leadersData || playersData.length === 0) return;
  fillLeaders("leaders-week", leadersData.week);
  fillLeaders("leaders-month", leadersData.month);
}

fetch("data/leaders.json")
  .then(response => response.json())
  .then(data => {
    leadersData = data;
    drawLeaders();
  })
  .catch(error => console.error("Could not load leaders:", error));



  // Awards (form-based nominees)
function fillAwards(listId, items, makeText) {
  const list = document.getElementById(listId);

  if (!items || items.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = "No nominees yet, check back after more matches.";
    list.appendChild(empty);
    return;
  }

  items.forEach(item => {
    const li = document.createElement("li");
    li.textContent = makeText(item);
    list.appendChild(li);
  });
}

function fillManagers(listId, items) {
  const list = document.getElementById(listId);
  list.innerHTML = "";

  if (!items || items.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = "No nominees yet, check back after more matches.";
    list.appendChild(empty);
    return;
  }

  items.slice(0, 5).forEach(m => {
    const crest = crestImg(m.crest);
    if (crest) crest.className = "rank-crest";
    list.appendChild(rankRow(
      crest,
      m.manager || "Unknown manager",
      `${m.team} · ${m.won} wins from ${m.played} games`,
      `${m.points} pts`
    ));
  });
}


function fillPlayerNominees(listId, items) {
  const list = document.getElementById(listId);
  list.innerHTML = "";

  if (!items || items.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = "No nominees yet, check back after more matches.";
    list.appendChild(empty);
    return;
  }

  items.forEach(p => {
    const found = findPlayer(p.name);
    const img = document.createElement("img");
    img.className = "player-photo";
    img.alt = "";
    loadPhoto(found || {}, img);

    const sub = found
      ? `${p.team} · Season: ${found.goals ?? "-"} goals, ${found.assists ?? "-"} assists`
      : p.team;
    list.appendChild(rankRow(img, p.name, sub, `${p.goals} ${p.goals === 1 ? "goal" : "goals"}`));
  });
}

// Needs both awards.json and the squads (for photos); whichever arrives last draws
let awardsData = null;
function drawAwards() {
  if (!awardsData || playersData.length === 0) return;
  fillPlayerNominees("awards-player", awardsData.playerNominees);
  fillManagers("awards-manager", awardsData.managerNominees);
  document.getElementById("awards-note").textContent = awardsData.note;
}


fetch("data/awards.json")
  .then(response => response.json())
  .then(data => {
    awardsData = data;
    drawAwards();
  })
  .catch(error => console.error("Could not load awards:", error));

  // Upcoming fixtures
function crestImg(url) {
  if (!url || !url.startsWith("https://")) return null;
  const img = document.createElement("img");
  img.src = url;
  img.alt = "";
  img.className = "team-crest";
  img.loading = "lazy";
  img.referrerPolicy = "no-referrer";
  img.onerror = () => img.remove();
  return img;
}

fetch("data/fixtures.json")
  .then(response => response.json())
  .then(fixtures => {
    const list = document.getElementById("fixtures-list");

    if (fixtures.length === 0) {
      const empty = document.createElement("li");
      empty.textContent = "No upcoming fixtures right now.";
      list.appendChild(empty);
      return;
    }

        const upcoming = fixtures.filter(f => new Date(f.date) > new Date());

    if (upcoming.length === 0) {
      const empty = document.createElement("li");
      empty.textContent = "No upcoming fixtures right now.";
      list.appendChild(empty);
      return;
    }

    upcoming.forEach(f => {
      const li = document.createElement("li");

      const when = document.createElement("small");
      when.textContent = new Date(f.date).toLocaleString("en-GB", {
        weekday: "short", day: "numeric", month: "short",
        hour: "2-digit", minute: "2-digit",
        timeZoneName: "short"
      }) + " | Matchday " + f.matchday;

      const match = document.createElement("div");
      const homeImg = crestImg(f.homeCrest);
      const awayImg = crestImg(f.awayCrest);
      if (homeImg) match.appendChild(homeImg);
      match.appendChild(document.createTextNode(f.home + " v " + f.away + " "));
      if (awayImg) match.appendChild(awayImg);

            li.appendChild(when);
      li.appendChild(match);

      li.style.cursor = "pointer";
      li.addEventListener("click", () => {
        const full = clubFixtures.find(m =>
          m.date === f.date && m.home === f.home && m.away === f.away)
          || clubFixtures.find(m =>
            m.status !== "FINISHED" && m.home === f.home && m.away === f.away);
        if (full) showH2H(full);
      });

      list.appendChild(li);
    });
  })
  .catch(error => console.error("Could not load fixtures:", error));

  // ---------- Tabs ----------
const tabBtnNews = document.getElementById("tab-btn-news");
const tabBtnAll = document.getElementById("tab-btn-all");
const viewNews = document.getElementById("view-news");
const viewAll = document.getElementById("view-all");

function showTab(which) {
  const showNews = which === "news";
  viewNews.hidden = !showNews;
  viewAll.hidden = showNews;
  tabBtnNews.classList.toggle("active", showNews);
  tabBtnAll.classList.toggle("active", !showNews);
}

tabBtnNews.addEventListener("click", () => showTab("news"));
tabBtnAll.addEventListener("click", () => showTab("all"));

// ---------- Value Watch (fair value estimates) ----------
let predictions = null;

function fillValueList(listId, ids) {
  const list = document.getElementById(listId);
  list.innerHTML = "";

  if (!ids || ids.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = "No players flagged right now.";
    list.appendChild(empty);
    return;
  }

  ids.forEach(id => {
    const pr = predictions.players[id];
    const found = playersData.find(p => String(p.apiId) === String(id));

    const img = document.createElement("img");
    img.className = "player-photo";
    img.alt = "";
    loadPhoto(found || {}, img);

    const sign = pr.diffPct > 0 ? "+" : "";
    const row = rankRow(
      img,
      pr.name,
      `${pr.club} · now ${euro.format(pr.value)} · fair ${euro.format(pr.fair)}`,
      `${sign}${pr.diffPct}%`
    );
    if (pr.diffPct < 0) row.querySelector(".rank-stat").classList.add("down");
    list.appendChild(row);
  });
}

// Needs predictions.json and the squads (for photos); whichever arrives last draws
let valueTab = "ALL";

// Needs predictions.json and the squads (for photos); whichever arrives last draws
function drawValueWatch() {
  if (!predictions || playersData.length === 0) return;
  const note = document.getElementById("value-note");
  note.textContent = predictions.model.note;

  // Build the All / Forwards / Midfielders tabs once
  if (!document.getElementById("value-tabs") && predictions.byPosition) {
    const bar = document.createElement("div");
    bar.id = "value-tabs";
    bar.className = "value-tabs";
    [["ALL", "All"], ["FW", "Forwards"], ["MF", "Midfielders"]].forEach(([key, label]) => {
      const b = document.createElement("button");
      b.textContent = label;
      b.dataset.tab = key;
      b.className = "value-tab" + (key === valueTab ? " active" : "");
      b.addEventListener("click", () => {
        valueTab = key;
        bar.querySelectorAll(".value-tab").forEach(x =>
          x.classList.toggle("active", x.dataset.tab === key));
        drawValueWatch();
      });
      bar.appendChild(b);
    });
    note.insertAdjacentElement("afterend", bar);
  }

  // Pick the lists for the selected tab (falls back to All if byPosition is missing)
  const src = valueTab === "ALL" || !predictions.byPosition
    ? predictions
    : predictions.byPosition[valueTab];

  ["value-under", "value-over"].forEach(id => {
    document.getElementById(id).innerHTML = "";
  });
  fillValueList("value-under", src.undervalued);
  fillValueList("value-over", src.overvalued);
}

fetch("data/predictions.json")
  .then(response => response.json())
  .then(data => {
    predictions = data;
    drawValueWatch();
  })
  .catch(error => console.error("Could not load predictions:", error));


  // Club fixtures (click a club in the table)
let clubFixtures = [];

fetch("data/club-fixtures.json")
  .then(response => response.json())
  .then(data => { clubFixtures = data; })
  .catch(error => console.error("Could not load club fixtures:", error));

function clubFixtureItem(m, teamId) {
  const li = document.createElement("li");

  const when = document.createElement("small");
  when.textContent = new Date(m.date).toLocaleDateString("en-GB", {
    weekday: "short", day: "numeric", month: "short"
  });

  // For finished games, add W / D / L from this club's point of view
  if (m.status === "FINISHED") {
    const isHome = m.homeId === teamId;
    const mine = isHome ? m.homeGoals : m.awayGoals;
    const theirs = isHome ? m.awayGoals : m.homeGoals;
    const result = mine > theirs ? "W" : mine < theirs ? "L" : "D";
    when.textContent += " | " + result;
  }

  const match = document.createElement("div");
  const homeImg = crestImg(m.homeCrest);
  const awayImg = crestImg(m.awayCrest);
  if (homeImg) match.appendChild(homeImg);

  const middle = m.status === "FINISHED" ? ` ${m.homeGoals} - ${m.awayGoals} ` : " v ";
  match.appendChild(document.createTextNode(m.home + middle + m.away + " "));
  if (awayImg) match.appendChild(awayImg);
  li.appendChild(when);
  li.appendChild(match);
  li.style.cursor = "pointer";
  li.addEventListener("click", () => showH2H(m));
  return li;
}

function fillClubList(listId, matches, teamId, emptyText) {
  const list = document.getElementById(listId);
  list.innerHTML = "";

  if (matches.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = emptyText;
    list.appendChild(empty);
    return;
  }

  matches.forEach(m => list.appendChild(clubFixtureItem(m, teamId)));
}

function showClubFixtures(teamId, clubName) {
  const mine = clubFixtures
    .filter(m => m.homeId === teamId || m.awayId === teamId)
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  const played = mine.filter(m => m.status === "FINISHED").slice(-5);
  const next = mine
    .filter(m => m.status !== "FINISHED" && m.status !== "POSTPONED")
    .slice(0, 5);

  document.getElementById("club-fixtures-title").textContent = clubName;
  fillClubList("club-previous", played, teamId, "No matches played yet.");
  fillClubList("club-next", next, teamId, "No upcoming matches.");

  const panel = document.getElementById("club-fixtures");
  panel.hidden = false;
  panel.scrollIntoView({ behavior: "smooth" });
}

document.getElementById("close-club-fixtures").addEventListener("click", () => {
  document.getElementById("club-fixtures").hidden = true;
});

// Last 5 results for a team before a given date, as ["W","D","L",...]
function formFor(teamId, beforeDate) {
  return clubFixtures
    .filter(m => m.status === "FINISHED"
      && (m.homeId === teamId || m.awayId === teamId)
      && new Date(m.date) < new Date(beforeDate))
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(-5)
    .map(m => {
      const isHome = m.homeId === teamId;
      const mine = isHome ? m.homeGoals : m.awayGoals;
      const theirs = isHome ? m.awayGoals : m.homeGoals;
      return mine > theirs ? "W" : mine < theirs ? "L" : "D";
    });
}

// The highest market value player in a club
function topPlayerFor(clubName) {
  const squad = playersData
    .filter(p => p.club === clubName && p.value != null)
    .sort((a, b) => b.value - a.value);
  return squad[0] || null;
}

function crestTag(url) {
  return url && url.startsWith("https://")
    ? `<img class="h2h-crest" src="${url}" alt="" referrerpolicy="no-referrer">`
    : "";
}

function millions(v) {
  return v != null ? "€" + Math.round(v / 1000000) + "M" : "-";
}

// Season goals scored / conceded per match
function seasonStats(teamId) {
  const games = clubFixtures.filter(m => m.status === "FINISHED"
    && (m.homeId === teamId || m.awayId === teamId));
  let scored = 0, conceded = 0;
  games.forEach(m => {
    const home = m.homeId === teamId;
    scored += home ? m.homeGoals : m.awayGoals;
    conceded += home ? m.awayGoals : m.homeGoals;
  });
  const n = games.length || 1;
  return { scored: scored / n, conceded: conceded / n };
}

function pointsPerGame(teamId) {
  const row = tableData.find(c => c.id === teamId);
  return row && row.played ? row.points / row.played : 0;
}

function squadValue(clubName) {
  return playersData
    .filter(p => p.club === clubName)
    .reduce((sum, p) => sum + (p.value || 0), 0);
}

// A simple estimate from league points per game, recent form and home advantage
function estimateOdds(match, homeForm, awayForm) {
  const pts = f => f.length
    ? f.reduce((s, r) => s + (r === "W" ? 3 : r === "D" ? 1 : 0), 0) / f.length
    : 1.4;
  const home = 0.6 * pointsPerGame(match.homeId) + 0.4 * pts(homeForm) + 0.3;
  const away = 0.6 * pointsPerGame(match.awayId) + 0.4 * pts(awayForm);
  const diff = home - away;
  const draw = 0.28 - 0.05 * Math.min(Math.abs(diff), 2);
  const homeShare = 1 / (1 + Math.exp(-1.2 * diff));
  const homeP = Math.round((1 - draw) * homeShare * 100);
  const drawP = Math.round(draw * 100);
  return { home: homeP, draw: drawP, away: 100 - homeP - drawP };
}

// Half circle gauge drawn with SVG
function gauge(pct, color) {
  return `
    <svg viewBox="0 0 100 55" class="gauge">
      <path d="M10 50 A40 40 0 0 1 90 50" pathLength="100" class="gauge-bg"/>
      <path d="M10 50 A40 40 0 0 1 90 50" pathLength="100" class="gauge-fill"
        style="stroke:${color};color:${color};stroke-dasharray:${pct} 100"/>
      <text x="50" y="46" class="gauge-text">${pct}%</text>
    </svg>`;
}

function formBoxes(form) {
  return form.map(r => `<span class="form-box form-${r}">${r}</span>`).join("");
}

// One comparison row: number on the left, label, number on the right, then a split bar
function statRow(label, a, b, format) {
  const total = (a + b) || 1;
  const aPct = Math.round(a / total * 100);
  return `
    <div class="h2h-stat">
      <div class="h2h-stat-nums"><span>${format(a)}</span><em>${label}</em><span>${format(b)}</span></div>
      <div class="h2h-bar">
        <div class="h2h-bar-home" style="width:${aPct}%"></div>
        <div class="h2h-bar-away" style="width:${100 - aPct}%"></div>
      </div>
    </div>`;
}

function playerCard(player, side) {
  if (!player) return `<div class="h2h-player ${side}">No player data</div>`;
  return `
    <div class="h2h-player ${side}">
      <img class="h2h-player-photo" alt="${player.name}">
      <strong>${player.name}</strong>
      <small>${player.club} · ${player.position}</small>
      <div class="h2h-pstats">
        <span><b>${millions(player.value)}</b>VALUE</span>
        <span><b>${player.goals ?? "-"}</b>GOALS</span>
        <span><b>${player.appearances ?? "-"}</b>STARTS</span>
      </div>
    </div>`;
}

// Past meetings between clubs. The file may not exist yet, so a failure is fine.
let h2hData = {};
fetch("data/h2h.json")
  .then(r => r.json())
  .then(d => { h2hData = d; })
  .catch(() => {});

// Same key whichever club is home: "57-66"
function pairKey(a, b) {
  return [a, b].sort((x, y) => x - y).join("-");
}

// All finished games between the two clubs, newest first
function meetingsBetween(idA, idB) {
  const all = [...(h2hData[pairKey(idA, idB)] || [])];

  clubFixtures
    .filter(m => m.status === "FINISHED"
      && ((m.homeId === idA && m.awayId === idB) || (m.homeId === idB && m.awayId === idA)))
    .forEach(m => {
      // skip it if the saved history already has this game
      if (!all.some(x => x.date.slice(0, 10) === m.date.slice(0, 10))) all.push(m);
    });

  return all.sort((a, b) => new Date(b.date) - new Date(a.date));
}

// Wins, draws and goals from the point of view of one club
function h2hRecord(meetings, homeId) {
  const r = { homeWins: 0, awayWins: 0, draws: 0, homeGoals: 0, awayGoals: 0 };
  meetings.forEach(m => {
    const mineIsHome = m.homeId === homeId;
    const mine = mineIsHome ? m.homeGoals : m.awayGoals;
    const theirs = mineIsHome ? m.awayGoals : m.homeGoals;
    r.homeGoals += mine;
    r.awayGoals += theirs;
    if (mine > theirs) r.homeWins++;
    else if (mine < theirs) r.awayWins++;
    else r.draws++;
  });
  return r;
}

function recordHTML(match) {
  const meetings = meetingsBetween(match.homeId, match.awayId);

  if (meetings.length === 0) {
    return `<div class="h2h-card h2h-record">
      <h3>HEAD TO HEAD</h3>
      <p class="h2h-note">No previous meetings in the data yet.</p>
    </div>`;
  }

  const r = h2hRecord(meetings, match.homeId);
  const pct = n => Math.round(n / meetings.length * 100);

  const rows = meetings.slice(0, 5).map(m => `
    <li>
      <small>${new Date(m.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</small>
      <span>${m.home} <b>${m.homeGoals} - ${m.awayGoals}</b> ${m.away}</span>
    </li>`).join("");

  return `
    <div class="h2h-card h2h-record">
      <h3>HEAD TO HEAD · LAST ${meetings.length} ${meetings.length === 1 ? "MEETING" : "MEETINGS"}</h3>
      <div class="h2h-record-nums">
        <div><b class="h2h-home-name">${r.homeWins}</b><small>${match.home} wins</small></div>
        <div><b>${r.draws}</b><small>Draws</small></div>
        <div><b class="h2h-away-name">${r.awayWins}</b><small>${match.away} wins</small></div>
      </div>
      <div class="h2h-bar">
        <div class="h2h-bar-home" style="width:${pct(r.homeWins)}%"></div>
        <div class="h2h-bar-draw" style="width:${pct(r.draws)}%"></div>
        <div class="h2h-bar-away" style="width:${pct(r.awayWins)}%"></div>
      </div>
      <p class="h2h-note">Goals: ${match.home} ${r.homeGoals} - ${r.awayGoals} ${match.away}</p>
      <ul class="h2h-meetings">${rows}</ul>
    </div>`;
}

function showH2H(match) {
  const homeForm = formFor(match.homeId, match.date);
  const awayForm = formFor(match.awayId, match.date);
  const homeStar = topPlayerFor(match.home);
  const awayStar = topPlayerFor(match.away);
  const odds = estimateOdds(match, homeForm, awayForm);
  const hs = seasonStats(match.homeId);
  const aws = seasonStats(match.awayId);

  const when = new Date(match.date).toLocaleString("en-GB", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
  });

  const body = document.getElementById("h2h-body");
  body.innerHTML = `
    <div class="h2h-teams">
      <div class="h2h-team home">
        ${crestTag(match.homeCrest)}
        <div><strong class="h2h-home-name">${match.home}</strong><small>HOME</small></div>
      </div>
      <div class="h2h-vs"><b>VS</b><br><small>${when}</small></div>
      <div class="h2h-team away">
        ${crestTag(match.awayCrest)}
        <div><strong class="h2h-away-name">${match.away}</strong><small>AWAY</small></div>
      </div>
    </div>

    <div class="h2h-win">
      <div>${gauge(odds.home, "#04f5ff")}<small>HOME</small></div>
      <div class="h2h-draw"><strong>${odds.draw}%</strong><small>DRAW</small></div>
      <div>${gauge(odds.away, "#ff2882")}<small>AWAY</small></div>
    </div>
    <p class="h2h-note">Win probability is an estimate from league points, recent form and home advantage.</p>
        ${recordHTML(match)}
    <div class="h2h-grid">
      <div class="h2h-card">
        <div class="h2h-formrow">
          <span>${formBoxes(homeForm)}</span><em>RECENT FORM</em><span>${formBoxes(awayForm)}</span>
        </div>
        ${statRow("Points per match", pointsPerGame(match.homeId), pointsPerGame(match.awayId), v => v.toFixed(2))}
        ${statRow("Goals per match", hs.scored, aws.scored, v => v.toFixed(1))}
        ${statRow("Conceded per match", hs.conceded, aws.conceded, v => v.toFixed(1))}
        ${statRow("Squad value", squadValue(match.home), squadValue(match.away), millions)}
      </div>

      <div class="h2h-card">
        <h3>MOST EXPENSIVE PLAYERS</h3>
        <div class="h2h-players">
          ${playerCard(homeStar, "home")}
          ${playerCard(awayStar, "away")}
        </div>
      </div>
    </div>
  `;

  // Photos need the fallback logic from loadPhoto, so set them after the HTML exists
  [[".home", homeStar], [".away", awayStar]].forEach(([side, p]) => {
    const img = body.querySelector(".h2h-player" + side + " .h2h-player-photo");
    if (img && p) loadPhoto(p, img);
  });

  const panel = document.getElementById("h2h-panel");
  panel.hidden = false;
  panel.scrollIntoView({ behavior: "smooth" });
}

document.getElementById("close-h2h").addEventListener("click", () => {
  document.getElementById("h2h-panel").hidden = true;
});

Promise.all([
  fetch("data/season-predictions.json").then(r => r.json()),
  fetch("data/table.json").then(r => r.json()),
]).then(([preds, table]) => {
  const byId = {};
  table.forEach(c => byId[c.id] = c);

  function fill(listId, key, count) {
    const list = document.getElementById(listId);
    preds.slice().sort((a, b) => b[key] - a[key]).slice(0, count).forEach(p => {
      const club = byId[p.id];
      if (!club) return;
      const li = document.createElement("li");
      li.innerHTML = `<img class="team-crest" src="${club.crest}" alt=""> <span>${club.club}</span> <strong>${p[key]}%</strong>`;
      list.appendChild(li);
    });
  }

  fill("pred-title", "title", 5);
  fill("pred-europe", "europe", 8);
  fill("pred-relegation", "relegation", 5);
    const homeList = document.getElementById("home-pred");
  function addHome(p, label, key) {
    const club = byId[p.id];
    if (!club) return;
    const li = document.createElement("li");
    li.innerHTML = `<img class="team-crest" src="${club.crest}" alt=""> <span>${club.club}</span> <strong>${label} ${p[key]}%</strong>`;
    homeList.appendChild(li);
  }
  preds.slice().sort((a, b) => b.title - a.title).slice(0, 2).forEach(p => addHome(p, "Title", "title"));
  preds.slice().sort((a, b) => b.relegation - a.relegation).slice(0, 2).forEach(p => addHome(p, "Relegation", "relegation"));
}).catch(err => console.error("Could not load predictions:", err));