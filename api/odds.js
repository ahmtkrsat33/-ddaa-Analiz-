const BASE = "https://v3.football.api-sports.io";
async function get(path,key){
 const response=await fetch(BASE+path,{headers:{"x-apisports-key":key},signal:AbortSignal.timeout(10000)});
 let data;try{data=await response.json();}catch{return {rows:[],error:"INVALID_PROVIDER_RESPONSE"};}
 if(!response.ok||(data.errors&&Object.keys(data.errors).length)){
  const keys=Object.keys(data.errors||{});console.error("API-Football odds provider error",response.status,keys.join(","));
  return {rows:[],error:keys.includes("requests")?"REQUEST_QUOTA_EXCEEDED":keys.length?keys.join(","):"HTTP_"+response.status};
 }
 return {rows:data.response||[],error:null};
}
function numOdd(v){const n=Number(v);return Number.isFinite(n)&&n>1?n:null;}
function normalize(rows){
 const markets={matchResult:{home:null,draw:null,away:null},overUnder25:{over:null,under:null},bothTeamsScore:{yes:null,no:null},doubleChance:{homeDraw:null,homeAway:null,drawAway:null}},books={};
 const put=(market,side,odd,book)=>{const n=numOdd(odd);if(n&&(!markets[market][side]||n>markets[market][side])){markets[market][side]=n;books[market+":"+side]=book||"";}};
 for(const row of rows){const bks=row.bookmakers||[];const sources=bks.length?bks.map(b=>({name:b.name,bets:b.bets||[]})):[{name:row.bookmaker?.name||"",bets:row.odds||[]}];
  for(const src of sources)for(const bet of src.bets||[]){const name=String(bet.name||"").toLowerCase();for(const v of bet.values||[]){const label=String(v.value||v.name||"").toLowerCase().replace(/[_-]/g," ").trim();
   if(name.includes("match winner")||name.includes("1x2")||name==="winner"){if(["home","1","team 1"].includes(label))put("matchResult","home",v.odd,src.name);if(["draw","x"].includes(label))put("matchResult","draw",v.odd,src.name);if(["away","2","team 2"].includes(label))put("matchResult","away",v.odd,src.name);}
   if(name.includes("over/under")||name.includes("goals over")||name.includes("total goals")){if(/over 2[.,]5/.test(label))put("overUnder25","over",v.odd,src.name);if(/under 2[.,]5/.test(label))put("overUnder25","under",v.odd,src.name);}
   if(name.includes("both teams")||name.includes("both team to score")||name==="btts"){if(["yes","y","both teams to score - yes"].includes(label))put("bothTeamsScore","yes",v.odd,src.name);if(["no","n","both teams to score - no"].includes(label))put("bothTeamsScore","no",v.odd,src.name);}
   if(name.includes("double chance")){if(["home/draw","home or draw","1x"].includes(label))put("doubleChance","homeDraw",v.odd,src.name);if(["home/away","home or away","12"].includes(label))put("doubleChance","homeAway",v.odd,src.name);if(["draw/away","draw or away","x2"].includes(label))put("doubleChance","drawAway",v.odd,src.name);}
  }}
 }
 return Object.values(markets).some(g=>Object.values(g).some(Boolean))?{...markets,bookmakers:books,bookmaker:"API-Football"}:null;
}
module.exports=async function handler(req,res){
 res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","s-maxage=900, stale-while-revalidate=1800");
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"METHOD_NOT_ALLOWED"});}
 const id=String(req.query.id||"");if(!/^[0-9]+$/.test(id))return res.status(400).json({error:"INVALID_FIXTURE_ID",note:"Geçerli maç numarası gerekli."});
 const key=process.env.API_FOOTBALL_KEY;if(!key)return res.status(503).json({error:"PROVIDER_NOT_CONFIGURED",note:"Oran sağlayıcısı yapılandırılmamış."});
 try{const pre=await get("/odds?fixture="+encodeURIComponent(id),key);let odds=normalize(pre.rows),providerError=pre.error,source="prematch";
  if(!odds&&!providerError){const live=await get("/odds/live?fixture="+encodeURIComponent(id),key);odds=normalize(live.rows);providerError=live.error;source="live";}
  if(providerError)return res.status(200).json({fixtureId:id,odds:null,providerError,quotaExceeded:providerError==="REQUEST_QUOTA_EXCEEDED",note:providerError==="REQUEST_QUOTA_EXCEEDED"?"API-Football istek kotası dolu. Kota yenilenmeden gerçek oran alınamaz.": "Bu maç için oran sağlayıcısı veri döndürmedi veya paket kapsamı sınırlı.",fetchedAt:new Date().toISOString()});
  return res.status(200).json({fixtureId:id,source,odds,fetchedAt:new Date().toISOString(),note:odds?null:"Sağlayıcı bu karşılaşma için henüz oran yayımlamamış."});
 }catch(error){console.error("Odds lookup failed",String(error?.message||"provider error").slice(0,160));return res.status(200).json({fixtureId:id,odds:null,providerError:"UPSTREAM_UNAVAILABLE",note:"Oran sağlayıcısına şu anda ulaşılamıyor.",fetchedAt:new Date().toISOString()});}
};