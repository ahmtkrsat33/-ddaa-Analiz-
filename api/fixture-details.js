const BASE = "https://v3.football.api-sports.io";

async function provider(path, key) {
  const response = await fetch(BASE + path, {
    headers: { "x-apisports-key": key },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error("PROVIDER_ERROR");
  const data = await response.json();
  if (data.errors && Object.keys(data.errors).length) throw new Error("PROVIDER_RESPONSE_ERROR");
  return data.response || [];
}

function summarizeTeam(fixtures, teamId) {
  const rows = fixtures.map((x) => {
    const isHome = x.teams.home.id === teamId;
    const scored = isHome ? x.goals.home : x.goals.away;
    const conceded = isHome ? x.goals.away : x.goals.home;
    let result = "D";
    if (scored !== null && conceded !== null) result = scored > conceded ? "W" : scored < conceded ? "L" : "D";
    return {
      date: x.fixture.date,
      opponent: isHome ? x.teams.away.name : x.teams.home.name,
      homeAway: isHome ? "İç saha" : "Deplasman",
      scored,
      conceded,
      result
    };
  });
  const played = rows.filter((x) => x.scored !== null && x.conceded !== null);
  const n = played.length || 1;
  return {
    played: played.length,
    form: played.map((x) => x.result).join(" "),
    wins: played.filter((x) => x.result === "W").length,
    draws: played.filter((x) => x.result === "D").length,
    losses: played.filter((x) => x.result === "L").length,
    goalsFor: played.reduce((s, x) => s + x.scored, 0),
    goalsAgainst: played.reduce((s, x) => s + x.conceded, 0),
    avgGoalsFor: Number((played.reduce((s, x) => s + x.scored, 0) / n).toFixed(2)),
    avgGoalsAgainst: Number((played.reduce((s, x) => s + x.conceded, 0) / n).toFixed(2)),
    recent: rows
  };
}

module.exports = async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "METHOD_NOT_ALLOWED", message: "Yalnızca GET isteği kabul edilir." });
  }
  const key = process.env.API_FOOTBALL_KEY;
  if (!key) return res.status(503).json({ error: "PROVIDER_NOT_CONFIGURED", message: "API_FOOTBALL_KEY ayarlanmamış." });
  const id = String(req.query.id || "");
  if (!/^\d+$/.test(id)) return res.status(400).json({ error: "INVALID_FIXTURE_ID", message: "Geçerli bir maç numarası gerekli." });

  try {
    const found = await provider("/fixtures?id=" + encodeURIComponent(id), key);
    if (!found.length) return res.status(404).json({ error: "FIXTURE_NOT_FOUND", message: "Maç bulunamadı." });
    const match = found[0];
    const homeId = match.teams.home.id;
    const awayId = match.teams.away.id;
    const [homeRecent, awayRecent] = await Promise.all([
      provider("/fixtures?team=" + homeId + "&last=5", key),
      provider("/fixtures?team=" + awayId + "&last=5", key)
    ]);
    return res.status(200).json({
      provider: "API-Football",
      fetchedAt: new Date().toISOString(),
      match: {
        id: match.fixture.id,
        date: match.fixture.date,
        status: match.fixture.status.short,
        venue: match.fixture.venue ? match.fixture.venue.name : null,
        referee: match.fixture.referee || null,
        league: match.league.name,
        country: match.league.country,
        round: match.league.round || null,
        home: { id: homeId, name: match.teams.home.name, logo: match.teams.home.logo, winner: match.teams.home.winner },
        away: { id: awayId, name: match.teams.away.name, logo: match.teams.away.logo, winner: match.teams.away.winner },
        score: { home: match.goals.home, away: match.goals.away },
        halftime: match.score ? match.score.halftime : null
      },
      form: {
        home: summarizeTeam(homeRecent, homeId),
        away: summarizeTeam(awayRecent, awayId)
      },
      sampleNote: "Son 5 sağlayıcı kaydı; eksik veya ertelenmiş maçlar nedeniyle oynanan maç sayısı 5'ten az olabilir."
    });
  } catch (error) {
    return res.status(502).json({
      error: "DETAILS_UNAVAILABLE",
      message: "Maç detayları şu anda alınamıyor. Biraz sonra tekrar deneyin."
    });
  }
};
