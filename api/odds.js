const BASE = "https://v3.football.api-sports.io";

async function get(path,key){
 const response=await fetch(BASE+path,{headers:{"x-apisports-key":key},signal:AbortSignal.timeout(10000)});
 const data=await response.json();
 if(!response.ok||(data.errors&&Object.keys(data.errors).length))return [];
 return data.response||[];
}
function numOdd(v){const n=Number(v);return Number.isFinite(n)&&n>1?n:null;}
function normalize(rows){
 const markets={
  matchResult:{home:null,draw:null,away:null},
  overUnder25:{over:null,under:null},
  bothTeamsScore:{yes:null,no:null},
  doubleChance:{homeDraw:null,homeAway:null,drawAway:null}
 };
 const books={};
 const put=(market,side,odd,book)=>{
  const n=numOdd(odd);
  if(n&&(!markets[market][side]||n>markets[market][side])){
   markets[market][side]=n;
   books[market+":"+side]=book||"";
  }
 };
 for(const row of rows){
  const bookmakerRows=row.bookmakers||[];
  const fallback=row.bookmaker?.name||"";
  const sources=bookmakerRows.length?bookmakerRows.map(b=>({name:b.name, bets:b.bets||[]})):[{name:fallback,bets:row.odds||[]}];
  for(const source of sources){
   for(const bet of source.bets){
    const name=String(bet.name||"").toLowerCase();
    const values=bet.values||[];
    for(const v of values){
     const label=String(v.value||v.name||"").toLowerCase().replace(/[_-]/g," ").trim();
     if(name.includes("match winner")||name.includes("1x2")||name==="winner"){
      if(["home","1","team 1"].includes(label))put("matchResult","home",v.odd,source.name);
      if(["draw","x"].includes(label))put("matchResult","draw",v.odd,source.name);
      if(["away","2","team 2"].includes(label))put("matchResult","away",v.odd,source.name);
     }
     if(name.includes("over/under")||name.includes("goals over")||name.includes("total goals")){
      if(/over 2[.,]5/.test(label))put("overUnder25","over",v.odd,source.name);
      if(/under 2[.,]5/.test(label))put("overUnder25","under",v.odd,source.name);
     }
     if(name.includes("both teams")||name.includes("both team to score")||name==="btts"){
      if(["yes","y","both teams to score - yes"].includes(label))put("bothTeamsScore","yes",v.odd,source.name);
      if(["no","n","both teams to score - no"].includes(label))put("bothTeamsScore","no",v.odd,source.name);
     }
     if(name.includes("double chance")){
      if(["home/draw","home or draw","1x"].includes(label))put("doubleChance","homeDraw",v.odd,source.name);
      if(["home/away","home or away","12"].includes(label))put("doubleChance","homeAway",v.odd,source.name);
      if(["draw/away","draw or away","x2"].includes(label))put("doubleChance","drawAway",v.odd,source.name);
     }
    }
   }
  }
 }
 const has=Object.values(markets).some(group=>Object.values(group).some(Boolean));
 if(!has)return null;
 return {matchResult:markets.matchResult,overUnder25:markets.overUnder25,bothTeamsScore:markets.bothTeamsScore,doubleChance:markets.doubleChance,bookmakers:books,bookmaker:"Mevcut en iyi seçim oranları"};
}
module.exports=async function handler(req,res){
 res.setHeader("Content-Type","application/json; charset=utf-8");
 res.setHeader("Cache-Control","s-maxage=900, stale-while-revalidate=1800");
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"METHOD_NOT_ALLOWED"});}
 const id=String(req.query.id||"");
 if(!/^[0-9]+$/.test(id))return res.status(400).json({error:"INVALID_FIXTURE_ID",message:"Geçerli maç numarası gerekli."});
 const key=process.env.API_FOOTBALL_KEY;
 if(!key)return res.status(503).json({error:"PROVIDER_NOT_CONFIGURED",message:"Oran sağlayıcısı yapılandırılmamış."});
 try{
  let rows=await get("/odds?fixture="+encodeURIComponent(id),key);
  let odds=normalize(rows),source="prematch";
  if(!odds){rows=await get("/odds/live?fixture="+encodeURIComponent(id),key);odds=normalize(rows);source="live";}
  return res.status(200).json({fixtureId:id,source,odds,fetchedAt:new Date().toISOString(),note:odds?null:"Bu karşılaşma için sağlayıcıdan oran verisi dönmedi."});
 }catch(error){
  console.error("Odds lookup failed",String(error&&error.message||"provider error").slice(0,180));
  return res.status(200).json({fixtureId:id,odds:null,note:"Oran verisi şu anda alınamıyor.",fetchedAt:new Date().toISOString()});
 }
};
