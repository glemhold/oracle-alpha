import { logReturns, mean, stdev } from "../indicators";
import { lognormalSummary } from "../analysis-math";
import { quantile, seededRandom, validateSeries, evaluateProbabilities } from "./statistics-engine";
export function scenarioParameters(closes:number[], horizon=60) {
  validateSeries(closes,30); if(closes.some(v=>v<=0)||!Number.isInteger(horizon)||horizon<1||horizon>252) throw new Error("Invalid scenario inputs");
  const rets=logReturns(closes).slice(-90), sigma=stdev(rets), mu=mean(rets.slice(-60));
  const cap=Math.min(.35,Math.max(.06,sigma*Math.sqrt(horizon)*.75+.06));
  return {mu, sigma, drift:Math.max(-cap,Math.min(cap,mu*horizon)), variance:sigma**2*horizon};
}
export function simulateScenario(closes:number[], spot:number, horizon=60, paths=200, seed=42) {
  if(!Number.isFinite(spot)||spot<=0||!Number.isInteger(paths)||paths<50||paths>400) throw new Error("Invalid simulation size or spot");
  const params=scenarioParameters(closes,horizon), random=seededRandom(seed);
  const normal=()=>Math.sqrt(-2*Math.log(random()))*Math.cos(2*Math.PI*random());
  const all=Array.from({length:paths},()=>{ const path=[spot]; for(let t=0;t<horizon;t++) {const next=path[t]*Math.exp(params.drift/horizon+params.sigma*normal()); if(!Number.isFinite(next)||next<=0) throw new Error("Scenario overflow"); path.push(next);} return path; });
  const fan={p05:[] as number[],p25:[] as number[],p50:[] as number[],p75:[] as number[],p95:[] as number[]};
  for(let t=0;t<=horizon;t++){const col=all.map(p=>p[t]); for(const [k,q] of Object.entries({p05:.05,p25:.25,p50:.5,p75:.75,p95:.95})) fan[k as keyof typeof fan].push(quantile(col,q));}
  const terminals=all.map(p=>p[horizon]);
  return {fan, sample_paths:all.slice(0,30), params, seed, analytical:lognormalSummary(spot,params.drift,params.variance), terminal:{expected:mean(terminals),prob_up:terminals.filter(v=>v>spot).length/paths,prob_up_10pct:terminals.filter(v=>v>spot*1.1).length/paths,prob_dn_10pct:terminals.filter(v=>v<spot*.9).length/paths,p05:quantile(terminals,.05),p95:quantile(terminals,.95)}};
}
export function historicalEvaluation(closes:number[]) {
  validateSeries(closes,120); const probabilities:number[]=[], outcomes:number[]=[];
  for(let i=60;i<closes.length-5;i+=5){const input=closes.slice(Math.max(0,i-90),i+1); const p=scenarioParameters(input,5); probabilities.push(lognormalSummary(closes[i],p.drift,p.variance).pUp); outcomes.push(closes[i+5]>closes[i]?1:0);}
  return {...evaluateProbabilities(probabilities,outcomes), methodology:"Walk-forward five-session holdout, non-overlapping outcomes, no future data in each fit; exploratory historical evaluation, not future accuracy."};
}
export function scenarioSensitivity(closes:number[],spot:number,horizon=60) {
  const p=scenarioParameters(closes,horizon); return [.75,1,1.25].map(scale=>({volatilityScale:scale,...lognormalSummary(spot,p.drift,p.variance*scale**2)}));
}
