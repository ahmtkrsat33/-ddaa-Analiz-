const API_URL = "https://v3.football.api-sports.io/fixtures";

module.exports = async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "METHOD_NOT_ALLOWED", message: "Yalnızca GET isteği kabul edilir." });
  }

  const key = process.env.API_FOOTBALL_KEY;
  if (!key) {
    return res.status(503).json({
      error: "PROVIDER_NOT_CONFIGURED",
      message: "Canlı fikstür bağlantısı henüz etkinleştirilmedi. API_FOOTBALL_KEY ortam değişkeni gerekli."
    });
  }

  const date = typeof req.query.date === "string" ? req.query.date : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: "INVALID_DATE", message: "Tarih YYYY-MM-DD biçiminde olmalı." });
  }

  try {
    const url = new URL(API_URL);
    url.searchParams.set("date", date);
    url.searchParams.set("timezone", "Europe/Istanbul");

    const response = await fetch(url.toString(), {
      headers: { "x-apisports-key": key },
      signal: AbortSignal.timeout(12000)
    });

    if (!response.ok) {
      return res.status(502).json({
        error: "PROVIDER_ERROR",
        message: "Futbol veri sağlayıcısı geçici olarak yanıt vermedi.",
        providerStatus: response.status
      });
    }

    const payload = await response.json();
    if (payload.errors && Object.keys(payload.errors).length) {
      console.error("API-Football fixtures error keys", Object.keys(payload.errors || {}));
      return res.status(502).json({error:"PROVIDER_RESPONSE_ERROR",message:"Futbol veri sağlayıcısı isteği reddetti. API anahtarı, paket kapsamı veya istek kotası kontrol edilmeli.",providerErrorKeys:Object.keys(payload.errors||{})});
    }

    const finishedStatuses = new Set(["FT", "AET", "PEN", "AWD", "WO"]);
    const fixtures = (payload.response || []).filter((item) => {
      const status = item.fixture && item.fixture.status ? String(item.fixture.status.short || "").toUpperCase() : "";
      return !finishedStatuses.has(status);
    }).map((item) => ({
      id: item.fixture && item.fixture.id,
      date: item.fixture && item.fixture.date,
      status: item.fixture && item.fixture.status ? item.fixture.status.short : "—",
      elapsed: item.fixture && item.fixture.status ? item.fixture.status.elapsed : null,
      round: item.league ? item.league.round : null,
      country: item.league ? item.league.country : "",
      league: item.league ? item.league.name : "",
      home: item.teams && item.teams.home ? item.teams.home.name : "Ev sahibi",
      away: item.teams && item.teams.away ? item.teams.away.name : "Deplasman",
      goalsHome: item.goals ? item.goals.home : null,
      goalsAway: item.goals ? item.goals.away : null
    }));

    return res.status(200).json({
      provider: "API-Football",
      date,
      fetchedAt: new Date().toISOString(),
      count: fixtures.length,
      fixtures
    });
  } catch (error) {
    const timedOut = error && error.name === "TimeoutError";
    return res.status(502).json({
      error: timedOut ? "PROVIDER_TIMEOUT" : "UPSTREAM_UNAVAILABLE",
      message: timedOut ? "Futbol veri sağlayıcısı zaman aşımına uğradı." : "Canlı veri şu anda alınamıyor."
    });
  }
};
