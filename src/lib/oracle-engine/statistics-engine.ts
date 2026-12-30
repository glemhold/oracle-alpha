import { mean, stdev } from "../indicators";
export function validateSeries(values: number[], min = 2) {
  if (values.length < min || values.some(v => !Number.isFinite(v))) throw new Error(`At least ${min} finite observations required`);
}
export function quantile(values: number[], p: number): number {
  validateSeries(values, 1);
  if (!Number.isFinite(p) || p < 0 || p > 1) throw new Error("Invalid quantile");
  const sorted = [...values].sort((a,b) => a-b); const i = p * (sorted.length - 1), lo = Math.floor(i);
  return sorted[lo] + (sorted[Math.ceil(i)] - sorted[lo]) * (i - lo);
}
export function descriptive(values: number[]) {
  validateSeries(values);
  return { count: values.length, mean: mean(values), median: quantile(values, .5), sampleVariance: stdev(values) ** 2, min: Math.min(...values), max: Math.max(...values) };
}
export function covariance(x: number[], y: number[]): number {
  validateSeries(x); validateSeries(y); if (x.length !== y.length) throw new Error("Aligned equal-length observations required");
  const mx=mean(x), my=mean(y); return x.reduce((s,v,i)=>s+(v-mx)*(y[i]-my),0)/(x.length-1);
}
export function regression(x: number[], y: number[]) {
  const cov = covariance(x,y), variance = stdev(x)**2; if (variance === 0) throw new Error("Constant explanatory variable");
  const slope=cov/variance, intercept=mean(y)-slope*mean(x);
  const residuals=y.map((v,i)=>v-intercept-slope*x[i]); const sse=residuals.reduce((s,v)=>s+v*v,0), sst=y.reduce((s,v)=>s+(v-mean(y))**2,0);
  return { slope, intercept, rSquared: sst === 0 ? null : Math.max(0,1-sse/sst), residuals };
}
// Quadratic least-squares regression, a nonlinear curve in x with linear coefficients.
export function quadraticRegression(x: number[], y: number[]) {
  validateSeries(x,3); validateSeries(y,3); if(x.length!==y.length) throw new Error("Aligned observations required");
  const a = Array.from({length:3},(_,i)=>[...Array.from({length:3},(_,j)=>x.reduce((s,v)=>s+v**(i+j),0)), x.reduce((s,v,k)=>s+y[k]*v**i,0)]);
  for(let i=0;i<3;i++) { const pivot = a.map((row,k)=>({k,v:Math.abs(row[i])})).slice(i).sort((p,q)=>q.v-p.v)[0].k; [a[i],a[pivot]]=[a[pivot],a[i]]; const d=a[i][i]; if(Math.abs(d)<1e-12) throw new Error("Singular regression"); for(let j=i;j<4;j++) a[i][j]/=d; for(let k=0;k<3;k++) if(k!==i){const f=a[k][i]; for(let j=i;j<4;j++) a[k][j]-=f*a[i][j];} }
  return { intercept:a[0][3], linear:a[1][3], quadratic:a[2][3] };
}
export function rolling(values: number[], window: number) {
  validateSeries(values); if(!Number.isInteger(window)||window<2||window>values.length) throw new Error("Invalid window");
  return Array.from({length:values.length-window+1},(_,i)=>descriptive(values.slice(i,i+window)));
}
export function meanConfidenceInterval(values: number[]) {
  validateSeries(values,30); const margin=1.95996398454*stdev(values)/Math.sqrt(values.length);
  return { lower:mean(values)-margin, upper:mean(values)+margin, assumptions:"Approximate 95% normal interval; independent observations and a sufficiently large sample; not price prediction coverage." };
}
export function seededRandom(seed: number) {
  if(!Number.isFinite(seed)) throw new Error("Finite seed required"); let state=seed>>>0;
  return () => { state=(Math.imul(1664525,state)+1013904223)>>>0; return (state+.5)/4294967296; };
}
export function bootstrapMean(values:number[], seed=42, samples=500) {
  validateSeries(values); if(!Number.isInteger(samples)||samples<50||samples>2000||values.length>2000) throw new Error("Bootstrap size outside supported range");
  const random=seededRandom(seed); const means=Array.from({length:samples},()=>mean(values.map(()=>values[Math.floor(random()*values.length)])));
  return { lower:quantile(means,.025), upper:quantile(means,.975), seed, assumptions:"IID percentile bootstrap; serial dependence is not modeled." };
}
export function bayesianUpdate(prior:number, likelihoodIfTrue:number, likelihoodIfFalse:number) {
  if([prior,likelihoodIfTrue,likelihoodIfFalse].some(v=>!Number.isFinite(v)||v<0||v>1)) throw new Error("Probabilities must be between zero and one");
  const evidence=prior*likelihoodIfTrue+(1-prior)*likelihoodIfFalse; if(evidence===0) throw new Error("Zero-probability evidence");
  return prior*likelihoodIfTrue/evidence;
}
export function evaluateProbabilities(probabilities:number[], outcomes:number[]) {
  validateSeries(probabilities); if(probabilities.length!==outcomes.length||probabilities.some(v=>v<0||v>1)||outcomes.some(v=>v!==0&&v!==1)) throw new Error("Invalid evaluation observations");
  return { count:probabilities.length, brierScore:mean(probabilities.map((p,i)=>(p-outcomes[i])**2)), accuracyIsNotClaimed:true };
}
