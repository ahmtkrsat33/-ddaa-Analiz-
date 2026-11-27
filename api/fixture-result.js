const BASE = "https://v3.football.api-sports.io";
const FINISHED = new Set(["FT","AET","PEN","AWD","WO"]);

module.exports = async function handler(req,res){
 res.setHeader("Content-Type","application/json; charset=utf-8");
 res.setHeader("Cache-Control","s-maxage=120, stale-while-revalidate=300");
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"METHOD_NOT_ALLOWED"});}
 const id=String(req.query.id||"");
 if(!/^[0-9]+$/.test(id))return res.status(400).json({error:"INVALID_FIXTURE_ID"});
 const key=process.env.API_FOOTBALL_KEY;
 if(!key)return res.status(503).json({error:"PROVIDER_NOT_CONFIGURED"});
 try{
  const response=await fetch(BASE+"/fixtures?id="+encodeURIComponent(id),{headers:{"x-apisports-key":key},signal:AbortSignal.timeout(10000)});
  const payload=await response.json();
  if(!response.ok||(payload.errors&&Object.keys(payload.errors).length))return res.status(502).json({error:"PROVIDER_ERROR"});
  const item=(payload.response||[])[0];
  if(!item)return res.status(404).json({error:"FIXTURE_NOT_FOUND"});
  const status=String(item.fixture?.status?.short||"").toUpperCase();
  const home=item.goals?.home,away=item.goals?.away;
  const finished=FINISHED.has(status)&&home!==null&&home!==undefined&&away!==null&&away!==undefined;
  return res.status(200).json({fixtureId:id,status,finished,score:{home,away},home:item.teams?.home?.name||"",away:item.teams?.away?.name||"",checkedAt:new Date().toISOString()});
 }catch(error){
  console.error("Fixture result lookup failed",String(error?.message||"provider error").slice(0,160));
  return res.status(502).json({error:"RESULT_UNAVAILABLE",message:"Maç sonucu şu anda alınamıyor."});
 }
};
