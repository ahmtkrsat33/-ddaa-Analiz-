const BASE = "https://v3.football.api-sports.io";
async function get(path,key){
 const response=await fetch(BASE+path,{headers:{"x-apisports-key":key},signal:AbortSignal.timeout(12000)});
 let data;try{data=await response.json();}catch{return {rows:[],paging:null,error:"INVALID_PROVIDER_RESPONSE"};}
 if(!response.ok||(data.errors&&Object.keys(data.errors).length)){
  const keys=Object.keys(data.errors||{});console.error("API-Football odds provider error",response.status,keys.join(","));
  return {rows:[],paging:data.paging||null,error:keys.includes("requests")?"REQUEST_QUOTA_EXCEEDED":keys.length?keys.join(","):"HTTP_"+response.status};
 }
 return {rows:data.response||[],paging:data.paging||null,error:null};
}
function numOdd(v){const n=Number(v);return Number.isFinite(n)&&n>1?n:null;}
function normalize(rows){
 const markets={matchResult:{home:null,draw:null,away:null},overUnder15:{over:null,under:null},overUnder25:{over:null,under:null},overUnder35:{over:null,under:null},bothTeamsScore:{yes:null,no:null},doubleChance:{homeDraw:null,homeAway:null,drawAway:null}},books={};
 const put=(market,side,odd,book)=>{const n=numOdd(odd);if(n&&(!markets[market][side]||n>markets[market][side])){markets[market][side]=n;books[market+":"+side]=book||"";}};
 for(const row of rows){const bks=row.bookmakers||[];for(const src of bks.map(b=>({name:b.name,bets:b.bets||[]})))for(const bet of src.bets||[]){const name=String(bet.name||"").toLowerCase();for(const v of bet.values||[]){const label=String(v.value||v.name||"").toLowerCase().replace(/[_-]/g," ").trim();
  if(name.includes("match winner")||name.includes("1x2")||name==="winner"){if(["home","1","team 1"].includes(label))put("matchResult","home",v.odd,src.name);if(["draw","x"].includes(label))put("matchResult","draw",v.odd,src.name);if(["away","2","team 2"].includes(label))put("matchResult","away",v.odd,src.name);}
  if(name.includes("over/under")||name.includes("goals over")||name.includes("total goals")){const ou=label.match(/^(over|under)\\s+([0-9]+[.,]5)$/);if(ou){const marketKey="overUnder"+ou[2].replace(/[.,]/,"");if(markets[marketKey])put(marketKey,ou[1],v.odd,src.name);}}
  if(name.includes("both teams")||name.includes("both team to score")||name==="btts"){if(["yes","y","both teams to score - yes"].includes(label))put("bothTeamsScore","yes",v.odd,src.name);if(["no","n","both teams to score - no"].includes(label))put("bothTeamsScore","no",v.odd,src.name);}
  if(name.includes("double chance")){if(["home/draw","home or draw","1x"].includes(label))put("doubleChance","homeDraw",v.odd,src.name);if(["home/away","home or away","12"].includes(label))put("doubleChance","homeAway",v.odd,src.name);if(["draw/away","draw or away","x2"].includes(label))put("doubleChance","drawAway",v.odd,src.name);}
 }}}
 return Object.values(markets).some(g=>Object.values(g).some(Boolean))?{...markets,bookmakers:books,bookmaker:"API-Football"}:null;
}
module.exports=async function handler(req,res){
 res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","s-maxage=10800, stale-while-revalidate=21600");
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"METHOD_NOT_ALLOWED"});}
 const key=process.env.API_FOOTBALL_KEY;if(!key)return res.status(503).json({error:"PROVIDER_NOT_CONFIGURED",note:"Oran sağlayıcısı yapılandırılmamış."});
 const date=String(req.query.date||"");const page=Number(req.query.page||1);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isInteger(page)||page<1||page>50)return res.status(400).json({error:"INVALID_QUERY",note:"Tarih YYYY-MM-DD ve sayfa 1-50 arasında olmalı."});
 try{
  const result=await get("/odds?date="+encodeURIComponent(date)+"&timezone=Europe%2FIstanbul&page="+page,key);
  if(result.error){res.setHeader("Cache-Control","no-store");return res.status(200).json({date,page,oddsByFixture:{},pages:Number(result.paging?.total)||1,providerError:result.error,quotaExceeded:result.error==="REQUEST_QUOTA_EXCEEDED",note:result.error==="REQUEST_QUOTA_EXCEEDED"?"API-Football istek kotası dolu. Kota yenilenmeden gerçek oran alınamaz.":"Oran sağlayıcısı isteği reddetti veya yanıt veremedi."});}
  const oddsByFixture={};
  for(const row of result.rows){const id=String(row.fixture?.id||"");if(!id)continue;const odds=normalize([row]);if(odds)oddsByFixture[id]=odds;}
  return res.status(200).json({date,page,pages:Number(result.paging?.total)||1,count:result.rows.length,oddsByFixture,provider:"API-Football",fetchedAt:new Date().toISOString(),note:"Oranlar tarih bazında toplu sorgudan alınır; kapsam lig ve maç bazında değişebilir."});
 }catch(error){res.setHeader("Cache-Control","no-store");console.error("Odds lookup failed",String(error?.message||"provider error").slice(0,160));return res.status(200).json({date,page,oddsByFixture:{},pages:1,providerError:"UPSTREAM_UNAVAILABLE",note:"Oran sağlayıcısına şu anda ulaşılamıyor."});}
};
