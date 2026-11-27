const BASE = "https://v3.football.api-sports.io";

async function provider(path, key) {
  const response = await fetch(BASE + path, {
    headers: { "x-apisports-key": key },
    signal: AbortSignal.timeout(12000)
  });
  const data = await response.json();
  if (!response.ok || (data.errors && Object.keys(data.errors).length)) {
    const providerMessage = data.errors ? JSON.stringify(data.errors) : "HTTP " + response.status;
    throw new Error("API_FOOTBALL: " + providerMessage.slice(0, 300));
  }
  return data.response || [];
}

function summarizeTeam(fixtures, teamId) {
  const rows = fixtures.map((x) => {
    const isHome = Number(x.teams.home.id) === Number(teamId);
    const scored = isHome ? x.goals.home : x.goals.away;
    const conceded = isHome ? x.goals.away : x.goals.home;
    const result = scored === null || conceded === null ? "-" : scored > conceded ? "W" : scored < conceded ? "L" : "D";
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
  const goalsFor = played.reduce((s, x) => s + x.scored, 0);
  const goalsAgainst = played.reduce((s, x) => s + x.conceded, 0);
  return {
    played: played.length,
    form: played.map((x) => x.result).join(" "),
    wins: played.filter((x) => x.result === "W").length,
    draws: played.filter((x) => x.result === "D").length,
    losses: played.filter((x) => x.result === "L").length,
    goalsFor,
    goalsAgainst,
    avgGoalsFor: Number((goalsFor / n).toFixed(2)),
    avgGoalsAgainst: Number((goalsAgainst / n).toFixed(2)),
    recent: rows
  };
}

function emptyForm() {
  return { played: 0, form: "", wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, avgGoalsFor: 0, avgGoalsAgainst: 0, recent: [] };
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
  if (!/^[0-9]+$/.test(id)) return res.status(400).json({ error: "INVALID_FIXTURE_ID", message: "Geçerli bir maç numarası gerekli." });

  try {
    const found = await provider("/fixtures?id=" + encodeURIComponent(id), key);
    if (!found.length) return res.status(404).json({ error: "FIXTURE_NOT_FOUND", message: "Maç bulunamadı." });
    const match = found[0];
    const homeId = match.teams.home.id;
    const awayId = match.teams.away.id;
    const season = match.league.season;
    const homePath = "/fixtures?team=" + homeId + "&last=5" + (season ? "&season=" + season : "");
    const awayPath = "/fixtures?team=" + awayId + "&last=5" + (season ? "&season=" + season : "");
    const recentResults = await Promise.allSettled([
      provider(homePath, key),
      provider(awayPath, key),
      provider("/predictions?fixture=" + encodeURIComponent(id), key)
    ]);
    const homeRecent = recentResults[0].status === "fulfilled" ? recentResults[0].value : [];
    const awayRecent = recentResults[1].status === "fulfilled" ? recentResults[1].value : [];
    const predictionRows = recentResults[2].status === "fulfilled" ? recentResults[2].value : [];
    const predictionSource = predictionRows[0] || null;
    if (recentResults.some(x => x.status === "rejected")) {
      console.error("Optional match data unavailable", recentResults.filter(x => x.status === "rejected").map(x => String(x.reason && x.reason.message || "provider error")));
    }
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
        home: homeRecent.length ? summarizeTeam(homeRecent, homeId) : emptyForm(),
        away: awayRecent.length ? summarizeTeam(awayRecent, awayId) : emptyForm()
      },
      formAvailable: Boolean(homeRecent.length || awayRecent.length),
      prediction: predictionSource ? {
        advice: predictionSource.predictions && predictionSource.predictions.advice || null,
        winner: predictionSource.predictions && predictionSource.predictions.winner ? predictionSource.predictions.winner.name : null,
        winOrDraw: predictionSource.predictions && predictionSource.predictions.win_or_draw || null,
        underOver: predictionSource.predictions && predictionSource.predictions.under_over || null,
        goalsHome: predictionSource.predictions && predictionSource.predictions.goals ? predictionSource.predictions.goals.home : null,
        goalsAway: predictionSource.predictions && predictionSource.predictions.goals ? predictionSource.predictions.goals.away : null,
        percent: predictionSource.predictions && predictionSource.predictions.percent || null,
        comparison: predictionSource.comparison || null
      } : null,
      sampleNote: "Form verileri API-Football son 5 kayıt sorgusundan alınır. Sağlayıcı kapsamı sınırlıysa form bölümü boş kalabilir."
    });
  } catch (error) {
    console.error("Fixture details failed", String(error && error.message || "unknown error"));
    return res.status(502).json({
      error: "DETAILS_UNAVAILABLE",
      message: "Maç bilgisi sağlayıcıdan alınamadı. Lütfen biraz sonra tekrar deneyin."
    });
  }
};
