import { getHistory } from "./yahoo";
import { computeOracle100FromBars, type OracleInputs } from "./oracle100-core";
export { computeOracle100FromBars } from "./oracle100-core";
export type { OracleInputs, OracleOutput } from "./oracle100-core";
export async function computeOracle100(input: OracleInputs) {
  return computeOracle100FromBars(input, await getHistory(input.symbol, "1y", "1d"));
}
