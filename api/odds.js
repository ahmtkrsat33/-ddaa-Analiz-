const BASE = "https://v3.football.api-sports.io";
async function get(path,key){
 const response=await fetch(BASE+path,{headers:{"x-apisports-key":key},signal:AbortSignal.timeout(10000)});
 const data=await response.json();
 if(!response.ok||(data.errors&&Object.keys(data.errors).length))return [];
 return data.response||[];
}
function numOdd(v){const n=Number(v);return Number.isFinite(n)&&n>1?n:null;}
function normalize(rows){
 const best={home:null,draw:null,away:null},names={home:"",draw:"",away:""};
 const put=(side,odd,book)=>{const n=numOdd(odd);if(n&&(!best[side]||n>best[side])){best[side]=n;names[side]=book||"";}};
 for(const row of rows){
  const book=row.bookmakers?.[0]?.name||row.bookmaker?.name||"";
  const markets=row.bookmakers?.flatMap(b=>(b.bets||[]).map(x=>({name:x.name,values:x.values||[],book:b.name})))||row.odds||[];
  for(const market of markets){
   const name=String(market.name||"").toLowerCase();
   if(!name.includes("match winner")&&!name.includes("1x2")&&!name.includes("winner"))continue;
   for(const v of market.values||[]){
    const label=String(v.value||v.name||"").toLowerCase().trim();
    if(["home","1","team 1"].includes(label))put("home",v.odd,market.book||book);
    if(["draw","x"].includes(label))put("draw",v.odd,market.book||book);
    if(["away","2","team 2"].includes(label))put("away",v.odd,market.book||book);
   }
  }
 }
 const available=best.home||best.draw||best.away;
 return available?{matchResult:best,bookmaker:"En iyi mevcut oran"}:null;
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
  let odds=normalize(rows);
  let source="prematch";
  if(!odds){rows=await get("/odds/live?fixture="+encodeURIComponent(id),key);odds=normalize(rows);source="live";}
  return res.status(200).json({fixtureId:id,source,odds,fetchedAt:new Date().toISOString(),note:odds?null:"Bu karşılaşma için sağlayıcıdan oran verisi dönmedi."});
 }catch(error){
  console.error("Odds lookup failed",String(error&&error.message||"provider error").slice(0,180));
  return res.status(200).json({fixtureId:id,odds:null,note:"Oran verisi şu anda alınamıyor.",fetchedAt:new Date().toISOString()});
 }
};