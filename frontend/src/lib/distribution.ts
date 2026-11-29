export interface OutcomeRow {
  bits: string
  /** Probability without noise. */
  ideal: number
  /** Share of the noisy shots. */
  noisy: number
}

interface Options {
  limit?: number
  /** A bitstring that is listed even if it is not among the largest. */
  keep?: string
}

/** The outcomes that matter most, whether they are large ideally or with noise. */
export function topOutcomes(
  idealProbabilities: Record<string, number>,
  counts: Record<string, number>,
  shots: number,
  { limit = 8, keep }: Options = {},
): OutcomeRow[] {
  const row = (bits: string): OutcomeRow => ({
    bits,
    ideal: idealProbabilities[bits] ?? 0,
    noisy: (counts[bits] ?? 0) / shots,
  })
  const size = (r: OutcomeRow) => Math.max(r.ideal, r.noisy)
  const all = [...new Set([...Object.keys(idealProbabilities), ...Object.keys(counts)])].map(row)
  all.sort((a, b) => size(b) - size(a) || a.bits.localeCompare(b.bits))

  const top = all.slice(0, limit)
  if (keep !== undefined && !top.some((r) => r.bits === keep)) top.push(row(keep))
  return top
}
