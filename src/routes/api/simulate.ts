import { createFileRoute } from "@tanstack/react-router";
import { getHistory, getQuotes, currentPrice } from "@/lib/yahoo";
import { extractCloses } from "@/lib/indicators";
import { computeOracle100FromBars } from "@/lib/oracle100-core";
import { simulateScenario } from "@/lib/oracle-engine/scenario-engine";
export const Route=createFileRoute("/api/simulate")({server:{handlers:{GET:async({request})=>{
  const url=new URL(request.url), symbol=(url.searchParams.get("symbol")??"").trim().toUpperCase();
  const horizon=Number(url.searchParams.get("horizon")??60),paths=Number(url.searchParams.get("paths")??200),seed=Number(url.searchParams.get("seed")??42);
  if(!/^[A-Z^][A-Z0-9.\-=^]{0,11}$/.test(symbol)||!Number.isInteger(horizon)||horizon<5||horizon>252||!Number.isInteger(paths)||paths<50||paths>400||!Number.isInteger(seed)) return Response.json({error:"Invalid symbol, horizon, paths or seed"},{status:400});
  try{
    const [bars,quotes]=await Promise.all([getHistory(symbol,"1y","1d"),getQuotes([symbol]).catch(()=>[])]);
    const closes=extractCloses(bars); if(closes.length<60) return Response.json({error:"Insufficient historical observations"},{status:422});
    const quote=quotes[0],spot=currentPrice(quote)??closes[closes.length-1];
    const scenario=simulateScenario(closes,spot,horizon,paths,seed); let oracle=null;try{oracle=computeOracle100FromBars({symbol},bars);}catch{}
    return Response.json({symbol,horizon,paths,seed,last_price:spot,live_verified:quote?.isRealTime===true,quote_source:quote?.source??"historical bar",quote_observed_at:quote?.observedAt??null,mu_daily:scenario.params.mu,sigma_daily:scenario.params.sigma,behavioral_bias_daily:0,oracle_signal:oracle?.master.final_signal??null,fan:scenario.fan,sample_paths:scenario.sample_paths,terminal:scenario.terminal,generated_at:new Date().toISOString(),assumptions:"Independent normal daily log returns, capped historical mean drift; seed is reproducible; 5th–95th percentile model interval is not guaranteed coverage. Historical bars are not rewritten by current quotes."});
  }catch{return Response.json({error:"Historical data unavailable; no simulation fabricated."},{status:503});}
}}}});
