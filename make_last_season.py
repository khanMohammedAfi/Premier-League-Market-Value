#!/usr/bin/env python3
"""
One-time script: download last season's Premier League results from
football-data.org and save them as data/last-season.json.

Last season is finished, so you only need to run this once and commit the file.

Usage (from your project folder):
    export FOOTBALL_DATA_TOKEN="your-api-key"
    python3 make_last_season.py            # defaults to season 2025 (the 2025/26 season)
    python3 make_last_season.py 2025
"""
import json
import os
import sys
import urllib.request


def convert(raw, label):
    """Turn the API response into the same shape as club-fixtures.json."""
    matches = []
    for m in raw.get("matches", []):
        if m.get("status") != "FINISHED":
            continue
        full = (m.get("score") or {}).get("fullTime") or {}
        if full.get("home") is None or full.get("away") is None:
            continue
        home, away = m["homeTeam"], m["awayTeam"]
        matches.append({
            "date": m["utcDate"],
            "status": "FINISHED",
            "matchday": m["matchday"],
            "homeId": home["id"],
            "home": home.get("shortName") or home["name"],
            "awayId": away["id"],
            "away": away.get("shortName") or away["name"],
            "homeGoals": full["home"],
            "awayGoals": full["away"],
        })
    matches.sort(key=lambda x: (x["matchday"], x["date"]))
    return {"season": label, "matches": matches}


def main():
    season = int(sys.argv[1]) if len(sys.argv) > 1 else 2025
    token = os.environ.get("FOOTBALL_DATA_TOKEN")
    if not token:
        sys.exit("Set FOOTBALL_DATA_TOKEN first (your football-data.org API key).")

    url = f"https://api.football-data.org/v4/competitions/PL/matches?season={season}"
    req = urllib.request.Request(url, headers={"X-Auth-Token": token})
    with urllib.request.urlopen(req) as resp:
        raw = json.load(resp)

    out = convert(raw, f"{season}/{str(season + 1)[-2:]}")
    os.makedirs("data", exist_ok=True)
    with open("data/last-season.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False)
    print(f"Saved {len(out['matches'])} finished matches to data/last-season.json")


if __name__ == "__main__":
    main()
