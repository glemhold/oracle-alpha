export type Formula = { id: number; key: string; module: string; definition: string; dependencies: string[]; units: string; version: string; classification: string; validation: string; enabled: boolean };
export const FORMULAS: Formula[] = [
  {
    "id": 1,
    "key": "H1",
    "module": "H",
    "definition": "blend(Hprev[1], tanh(\u03b3 * Math.max(R_t, 0) * 50), \u03bb)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 2,
    "key": "H2",
    "module": "H",
    "definition": "blend(Hprev[2], tanh(\u03b3 * Math.max(-R_t, 0) * 50), \u03bb)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 3,
    "key": "H3",
    "module": "H",
    "definition": "tanh(H[1] - H[2])",
    "dependencies": [
      "H1",
      "H2"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 4,
    "key": "H4",
    "module": "H",
    "definition": "sigm(\u03b3 * H[2] * sigma_t)",
    "dependencies": [
      "H2"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 5,
    "key": "H5",
    "module": "H",
    "definition": "tanh(R_t * 50 * (1 + H[4]))",
    "dependencies": [
      "H4"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 6,
    "key": "H6",
    "module": "H",
    "definition": "sigm(\u03b3 * cumR)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 7,
    "key": "H7",
    "module": "H",
    "definition": "tanh(\u03b3 * (1 - sigma_t))",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 8,
    "key": "H8",
    "module": "H",
    "definition": "sigm(\u03b3 * sigma_t * Math.abs(H[3]))",
    "dependencies": [
      "H3"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 9,
    "key": "H9",
    "module": "H",
    "definition": "tanh(H[8] * H[3])",
    "dependencies": [
      "H8",
      "H3"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 10,
    "key": "H10",
    "module": "H",
    "definition": "tanh(\u03b3 * (sigma_t - 0.25))",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 11,
    "key": "H11",
    "module": "H",
    "definition": "tanh(H[1] * (1 - H[8]))",
    "dependencies": [
      "H1",
      "H8"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 12,
    "key": "H12",
    "module": "H",
    "definition": "tanh(\u03b3 * R_t * 50)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 13,
    "key": "H13",
    "module": "H",
    "definition": "sigm(Math.abs(R_t * 50) - sigma_t)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 14,
    "key": "H14",
    "module": "H",
    "definition": "tanh(rets.reduce((s, r) => s + sgn(r), 0) / rets.length)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 15,
    "key": "H15",
    "module": "H",
    "definition": "tanh(H[14] * H[11])",
    "dependencies": [
      "H14",
      "H11"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 16,
    "key": "H16",
    "module": "H",
    "definition": "tanh((lastClose - Pmax) / Pmax)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 17,
    "key": "H17",
    "module": "H",
    "definition": "tanh((lastClose - Pmin) / Pmin)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 18,
    "key": "H18",
    "module": "H",
    "definition": "tanh(H[4] * H[17])",
    "dependencies": [
      "H4",
      "H17"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 19,
    "key": "H19",
    "module": "H",
    "definition": "tanh(H[5] - H[12])",
    "dependencies": [
      "H5",
      "H12"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 20,
    "key": "H20",
    "module": "H",
    "definition": "tanh(R_t * 50 * H[14])",
    "dependencies": [
      "H14"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 21,
    "key": "H21",
    "module": "H",
    "definition": "tanh(H[3] * H[8])",
    "dependencies": [
      "H3",
      "H8"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 22,
    "key": "H22",
    "module": "H",
    "definition": "sigm(H[2])",
    "dependencies": [
      "H2"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 23,
    "key": "H23",
    "module": "H",
    "definition": "sigm(H[1])",
    "dependencies": [
      "H1"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 24,
    "key": "H24",
    "module": "H",
    "definition": "tanh(H.slice(1, 24).reduce((a, b) => a + b, 0) / 23)",
    "dependencies": [
      "H1",
      "H2",
      "H3",
      "H4",
      "H5",
      "H6",
      "H7",
      "H8",
      "H9",
      "H10",
      "H11",
      "H12",
      "H13",
      "H14",
      "H15",
      "H16",
      "H17",
      "H18",
      "H19",
      "H20",
      "H21",
      "H22",
      "H23"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 25,
    "key": "H25",
    "module": "H",
    "definition": "tanh(H.slice(1, 25).reduce((a, b, i) => a + b * wH[i], 0))",
    "dependencies": [
      "H1",
      "H2",
      "H3",
      "H4",
      "H5",
      "H6",
      "H7",
      "H8",
      "H9",
      "H10",
      "H11",
      "H12",
      "H13",
      "H14",
      "H15",
      "H16",
      "H17",
      "H18",
      "H19",
      "H20",
      "H21",
      "H22",
      "H23",
      "H24"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 26,
    "key": "I26",
    "module": "I",
    "definition": "tanh(newsVol / 20)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 27,
    "key": "I27",
    "module": "I",
    "definition": "tanh(posts\u0394 / 20)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 28,
    "key": "I28",
    "module": "I",
    "definition": "tanh(I[27] * (1 + H[21]))",
    "dependencies": [
      "I27",
      "H21"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 29,
    "key": "I29",
    "module": "I",
    "definition": "sigm(I[28] * H[8])",
    "dependencies": [
      "I28",
      "H8"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 30,
    "key": "I30",
    "module": "I",
    "definition": "1 - sigm(Math.abs(I[29]))",
    "dependencies": [
      "I29"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 31,
    "key": "I31",
    "module": "I",
    "definition": "tanh(I[28] * I[30] * H[3])",
    "dependencies": [
      "I28",
      "I30",
      "H3"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 32,
    "key": "I32",
    "module": "I",
    "definition": "sigm(I[31])",
    "dependencies": [
      "I31"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 33,
    "key": "I33",
    "module": "I",
    "definition": "tanh(I[31] - I[32])",
    "dependencies": [
      "I31",
      "I32"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 34,
    "key": "I34",
    "module": "I",
    "definition": "sigm(I[27])",
    "dependencies": [
      "I27"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 35,
    "key": "I35",
    "module": "I",
    "definition": "tanh(llmSent)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 36,
    "key": "I36",
    "module": "I",
    "definition": "sigm(algoFrac * 3 - 1.5)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 37,
    "key": "I37",
    "module": "I",
    "definition": "(1 - I[36]) * I[33] + I[36] * I[35]",
    "dependencies": [
      "I36",
      "I33",
      "I35"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 38,
    "key": "I38",
    "module": "I",
    "definition": "1 + sigm(I[27] * H[13])",
    "dependencies": [
      "I27",
      "H13"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 39,
    "key": "I39",
    "module": "I",
    "definition": "tanh(I[37] * I[38] / 2)",
    "dependencies": [
      "I37",
      "I38"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 40,
    "key": "I40",
    "module": "I",
    "definition": "tanh(I[39] * H[12])",
    "dependencies": [
      "I39",
      "H12"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 41,
    "key": "I41",
    "module": "I",
    "definition": "1 - sigm(sigma_t)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 42,
    "key": "I42",
    "module": "I",
    "definition": "tanh(I[40] * H[21])",
    "dependencies": [
      "I40",
      "H21"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 43,
    "key": "I43",
    "module": "I",
    "definition": "sigm(I[42])",
    "dependencies": [
      "I42"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 44,
    "key": "I44",
    "module": "I",
    "definition": "tanh(I[43])",
    "dependencies": [
      "I43"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 45,
    "key": "I45",
    "module": "I",
    "definition": "tanh(I[40] - I[44])",
    "dependencies": [
      "I40",
      "I44"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 46,
    "key": "I46",
    "module": "I",
    "definition": "sigm(I[33] * H[23])",
    "dependencies": [
      "I33",
      "H23"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 47,
    "key": "I47",
    "module": "I",
    "definition": "tanh(I[36] * I[31])",
    "dependencies": [
      "I36",
      "I31"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 48,
    "key": "I48",
    "module": "I",
    "definition": "tanh(I[29] * H[2])",
    "dependencies": [
      "I29",
      "H2"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 49,
    "key": "I49",
    "module": "I",
    "definition": "tanh(I[47] - I[48])",
    "dependencies": [
      "I47",
      "I48"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 50,
    "key": "I50",
    "module": "I",
    "definition": "tanh(I.slice(26, 50).reduce((a, b, i) => a + b * wI[i], 0))",
    "dependencies": [
      "I26",
      "I27",
      "I28",
      "I29",
      "I30",
      "I31",
      "I32",
      "I33",
      "I34",
      "I35",
      "I36",
      "I37",
      "I38",
      "I39",
      "I40",
      "I41",
      "I42",
      "I43",
      "I44",
      "I45",
      "I46",
      "I47",
      "I48",
      "I49"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 51,
    "key": "E51",
    "module": "E",
    "definition": "tanh(H[25] * I[50])",
    "dependencies": [
      "H25",
      "I50"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 52,
    "key": "E52",
    "module": "E",
    "definition": "sigm(E[51])",
    "dependencies": [
      "E51"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 53,
    "key": "E53",
    "module": "E",
    "definition": "sigm(H[2] * E[52])",
    "dependencies": [
      "H2",
      "E52"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 54,
    "key": "E54",
    "module": "E",
    "definition": "tanh(E[53])",
    "dependencies": [
      "E53"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 55,
    "key": "E55",
    "module": "E",
    "definition": "sigm(sigma_t)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 56,
    "key": "E56",
    "module": "E",
    "definition": "tanh(liqSpread)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 57,
    "key": "E57",
    "module": "E",
    "definition": "tanh(E[55] * E[56])",
    "dependencies": [
      "E55",
      "E56"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 58,
    "key": "E58",
    "module": "E",
    "definition": "tanh(H[7] * E[55])",
    "dependencies": [
      "H7",
      "E55"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 59,
    "key": "E59",
    "module": "E",
    "definition": "tanh(sigma_t)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 60,
    "key": "E60",
    "module": "E",
    "definition": "1 - tanh(depth)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 61,
    "key": "E61",
    "module": "E",
    "definition": "sigm(E[57] + E[54])",
    "dependencies": [
      "E57",
      "E54"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 62,
    "key": "E62",
    "module": "E",
    "definition": "1 + \u03b3 * E[61]",
    "dependencies": [
      "E61"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 63,
    "key": "E63",
    "module": "E",
    "definition": "tanh(E[54])",
    "dependencies": [
      "E54"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 64,
    "key": "E64",
    "module": "E",
    "definition": "tanh(E[57])",
    "dependencies": [
      "E57"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 65,
    "key": "E65",
    "module": "E",
    "definition": "tanh(E[58] - E[59])",
    "dependencies": [
      "E58",
      "E59"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 66,
    "key": "E66",
    "module": "E",
    "definition": "sigm(sigma_t * I[36])",
    "dependencies": [
      "I36"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 67,
    "key": "E67",
    "module": "E",
    "definition": "tanh((rates - 4) / 2)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 68,
    "key": "E68",
    "module": "E",
    "definition": "tanh(E[67])",
    "dependencies": [
      "E67"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 69,
    "key": "E69",
    "module": "E",
    "definition": "tanh(R_t * 50 * (1 - H[1]))",
    "dependencies": [
      "H1"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 70,
    "key": "E70",
    "module": "E",
    "definition": "sigm((lastClose - Pmean) / Pmean)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 71,
    "key": "E71",
    "module": "E",
    "definition": "tanh(shortInt * 5)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 72,
    "key": "E72",
    "module": "E",
    "definition": "sigm((lastClose - Pmean) / (Pmean * 0.1))",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 73,
    "key": "E73",
    "module": "E",
    "definition": "tanh(optVol / 10)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 74,
    "key": "E74",
    "module": "E",
    "definition": "tanh(E[61] * E[72])",
    "dependencies": [
      "E61",
      "E72"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 75,
    "key": "E75",
    "module": "E",
    "definition": "tanh(E.slice(51, 75).reduce((a, b, i) => a + b * wE[i], 0))",
    "dependencies": [
      "E51",
      "E52",
      "E53",
      "E54",
      "E55",
      "E56",
      "E57",
      "E58",
      "E59",
      "E60",
      "E61",
      "E62",
      "E63",
      "E64",
      "E65",
      "E66",
      "E67",
      "E68",
      "E69",
      "E70",
      "E71",
      "E72",
      "E73",
      "E74"
    ],
    "units": "dimensionless",
    "version": "2.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 76,
    "key": "S76",
    "module": "S",
    "definition": "tanh(H[25] - I[50])",
    "dependencies": [
      "H25",
      "I50"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 77,
    "key": "S77",
    "module": "S",
    "definition": "1 + \u03b3 * S[76] * E[75]",
    "dependencies": [
      "S76",
      "E75"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 78,
    "key": "S78",
    "module": "S",
    "definition": "tanh(R_t * 50 * S[77])",
    "dependencies": [
      "S77"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 79,
    "key": "S79",
    "module": "S",
    "definition": "tanh(S[78])",
    "dependencies": [
      "S78"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 80,
    "key": "S80",
    "module": "S",
    "definition": "0.5 + 0.5 * tanh(cumR)",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 81,
    "key": "S81",
    "module": "S",
    "definition": "tanh(2 - S[80])",
    "dependencies": [
      "S80"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 82,
    "key": "S82",
    "module": "S",
    "definition": "sigm(sigma_t * S[81])",
    "dependencies": [
      "S81"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 83,
    "key": "S83",
    "module": "S",
    "definition": "4 * S[82] * (1 - S[82]) - 0.5",
    "dependencies": [
      "S82"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 84,
    "key": "S84",
    "module": "S",
    "definition": "sigm(Math.abs(S[79]))",
    "dependencies": [
      "S79"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 85,
    "key": "S85",
    "module": "S",
    "definition": "(1 - S[84]) * Pmean + S[84] * lastClose",
    "dependencies": [
      "S84"
    ],
    "units": "quote currency",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 86,
    "key": "S86",
    "module": "S",
    "definition": "tanh(S[84] * S[83])",
    "dependencies": [
      "S84",
      "S83"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 87,
    "key": "S87",
    "module": "S",
    "definition": "sigm(rets.reduce((s, r) => s + Math.abs(r), 0))",
    "dependencies": [],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 88,
    "key": "S88",
    "module": "S",
    "definition": "tanh(H[25] * E[51])",
    "dependencies": [
      "H25",
      "E51"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 89,
    "key": "S89",
    "module": "S",
    "definition": "tanh(I[35] * E[57])",
    "dependencies": [
      "I35",
      "E57"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 90,
    "key": "S90",
    "module": "S",
    "definition": "tanh(S[88] + S[89])",
    "dependencies": [
      "S88",
      "S89"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 91,
    "key": "S91",
    "module": "S",
    "definition": "Math.exp(-\u03b3 * E[62] / 10)",
    "dependencies": [
      "E62"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 92,
    "key": "S92",
    "module": "S",
    "definition": "tanh(S[90] * S[91])",
    "dependencies": [
      "S90",
      "S91"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 93,
    "key": "S93",
    "module": "S",
    "definition": "tanh(S[92])",
    "dependencies": [
      "S92"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 94,
    "key": "S94",
    "module": "S",
    "definition": "Math.exp(\u03b3 * S[83] / 5)",
    "dependencies": [
      "S83"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 95,
    "key": "S95",
    "module": "S",
    "definition": "S[93] * S[94]",
    "dependencies": [
      "S93",
      "S94"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 96,
    "key": "S96",
    "module": "S",
    "definition": "tanh((lastClose - S[85]) / S[85])",
    "dependencies": [
      "S85"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 97,
    "key": "S97",
    "module": "S",
    "definition": "tanh(S[95] - S[96])",
    "dependencies": [
      "S95",
      "S96"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 98,
    "key": "S98",
    "module": "S",
    "definition": "tanh(E[69] * S[80])",
    "dependencies": [
      "E69",
      "S80"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 99,
    "key": "S99",
    "module": "S",
    "definition": "tanh(S[97] - S[98])",
    "dependencies": [
      "S97",
      "S98"
    ],
    "units": "dimensionless",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  },
  {
    "id": 100,
    "key": "S100",
    "module": "S",
    "definition": "lastClose * Math.exp(scale * S[99])",
    "dependencies": [
      "S99"
    ],
    "units": "quote currency",
    "version": "1.0.0",
    "classification": "custom heuristic",
    "validation": "regression-tested; not scientifically validated",
    "enabled": true
  }
];
export function formulaValue(state: { H: number[]; I: number[]; E: number[]; S: number[] }, id: number): number {
  if (!Number.isInteger(id) || id < 1 || id > 100) throw new Error("Unknown formula");
  const module = id <= 25 ? "H" : id <= 50 ? "I" : id <= 75 ? "E" : "S";
  return state[module][(id - 1) % 25];
}
