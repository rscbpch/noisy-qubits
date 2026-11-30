// The comparison grid data (Member 3): for each algorithm and noise option, the highest
// slider value that passes, without and with ZNE. It uses runTest(), the same function
// as the Run test button, so it works with sample data and with the real API.
import { runTest } from '../../api/client'
import type { AlgorithmId, NoiseType, RunRequest } from '../../api/types'
import type { TargetId } from '../../settings'

/** The columns are always the same four. */
export const COLUMNS: TargetId[] = ['uniform', 'FakeGuadalupe', 'FakeKolkata', 'FakeMontreal']

/** Each column does two searches: without ZNE and with ZNE. */
export const SEARCHES_PER_ROW = COLUMNS.length * 2

const MAX_SLIDER = 100

export interface Cell {
  without: number
  withZne: number
}

export interface CompareRow {
  algorithm: AlgorithmId
  /** The settings the row was searched with. Its slider, device and ZNE are not used. */
  request: RunRequest
  /** Same value for the same setup, so a row is never searched twice (plan, Section 13.8). */
  key: string
  /** The noise type the Uniform noise column used when this row was run. */
  noiseType: NoiseType
  readoutError: boolean
  cells: Record<TargetId, Cell>
}

// The settings of the last run, with the noise choice and slider changed for one probe.
function probeRequest(base: RunRequest, column: TargetId, slider: number, zne: boolean): RunRequest {
  if (column === 'uniform') {
    return { ...base, mode: 'uniform', device: undefined, slider: slider, zne: zne }
  }
  return { ...base, mode: 'device', device: column, slider: slider, zne: zne }
}

// Binary search for the highest passing slider value. 0 means even slider 1 fails.
// It assumes the result passes at low noise and fails at high noise (plan, Section 13.7).
async function highestPass(base: RunRequest, column: TargetId, zne: boolean, start: number): Promise<number> {
  let low = start // known to pass (0 = nothing known yet)
  let high = MAX_SLIDER + 1 // known to fail (101 = past the end)
  for (let step = 0; step < 10 && high - low > 1; step++) {
    const middle = Math.floor((low + high) / 2)
    const result = await runTest(probeRequest(base, column, middle, zne))
    // Without ZNE the verdict is PASS or FAIL. With ZNE, RECOVERED counts as passing too.
    if (result.verdict !== 'FAIL') {
      low = middle
    } else {
      high = middle
    }
  }
  return low
}

async function computeCell(base: RunRequest, column: TargetId, onSearchDone: () => void): Promise<Cell> {
  const without = await highestPass(base, column, false, 0)
  onSearchDone()
  // ZNE only runs when the raw test fails, so it can never do worse than without it.
  const withZne = await highestPass(base, column, true, without)
  onSearchDone()
  return { without: without, withZne: withZne }
}

/** One full row: all four columns, searched at the same time. */
export async function computeRow(
  base: RunRequest,
  onProgress: (done: number, total: number) => void,
): Promise<CompareRow> {
  let done = 0
  const jobs: Promise<Cell>[] = []
  for (let i = 0; i < COLUMNS.length; i++) {
    jobs.push(
      computeCell(base, COLUMNS[i], () => {
        done = done + 1
        onProgress(done, SEARCHES_PER_ROW)
      }),
    )
  }
  const cells = await Promise.all(jobs)

  const byColumn = {} as Record<TargetId, Cell>
  for (let i = 0; i < COLUMNS.length; i++) {
    byColumn[COLUMNS[i]] = cells[i]
  }
  return {
    algorithm: base.params.algorithm,
    request: base,
    key: setupKey(base),
    noiseType: base.noiseType,
    readoutError: base.readoutError,
    cells: byColumn,
  }
}

/**
 * What decides a row: the algorithm and its inputs, the noise type for the
 * Uniform noise column, and the shots. The slider, device and ZNE switch do not
 * matter, because every column searches all slider values with and without ZNE.
 */
export function setupKey(request: RunRequest): string {
  const { params, noiseType, readoutError, shots } = request
  return JSON.stringify({ params, noiseType, readoutError, shots })
}

/** Adds a row, or replaces the row of the same algorithm (one row per algorithm, plan Section 9.3). */
export function putRow(rows: CompareRow[], row: CompareRow): CompareRow[] {
  const next: CompareRow[] = []
  let replaced = false
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].algorithm === row.algorithm) {
      next.push(row)
      replaced = true
    } else {
      next.push(rows[i])
    }
  }
  if (!replaced) {
    next.push(row)
  }
  return next
}