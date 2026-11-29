export interface Scale {
  max: number;     
  ticks: number[];  
  format: (v: number) => string;
}

const STEPS = [0.005, 0.01, 0.02, 0.025, 0.05, 0.1, 0.2, 0.25];
const INTERVALS = 4;

export const formatPercent = (fraction: number): string =>
  `${Number((fraction * 100).toFixed(1))}%`;

export function niceScale(highest: number, autoscale: boolean): Scale {
  if (!autoscale || !(highest > 0) || highest >= 0.87) {
    return { max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], format: formatPercent };
  }
  const target = highest * 1.15; // headroom for the value label
  const step = STEPS.find((s) => s * INTERVALS >= target) ?? 0.25;
  const decimals = Number.isInteger(Number((step * 100).toFixed(6))) ? 0 : 1;
  return {
    max: step * INTERVALS,
    ticks: Array.from({ length: INTERVALS + 1 }, (_, i) => Number((i * step).toFixed(6))),
    format: (v) => `${Number((v * 100).toFixed(decimals))}%`,
  };
}