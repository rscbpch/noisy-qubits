// Highest passing slider without and with ZNE, from the offline experiment
// (docs/noise-table.md, 1024 shots, 10 qubits, one fixed input per algorithm).
// Owner: Member 5. Regenerate with:
//   uv run python -m noisy_qubits.experiments.noise_table --out results
// then copy the numbers here.
import type { AlgorithmId, DeviceId, NoiseType } from '../api/types'

/** A noise type in uniform mode, or a fake device. */
export type NoiseSetting = NoiseType | DeviceId

export interface PassRange {
  without: number
  withZne: number
}

/** Deutsch-Jozsa has two rows: the balanced oracle cannot fail (see the notes in the doc). */
export type TableRow = AlgorithmId | 'deutsch_jozsa_balanced'

const r = (without: number, withZne: number): PassRange => ({ without, withZne })
const ALWAYS = r(100, 100)

export const NOISE_TABLE: Record<TableRow, Partial<Record<NoiseSetting, PassRange>>> = {
  superposition: {
    depolarizing: ALWAYS, bit_flip: ALWAYS, phase_flip: ALWAYS, amplitude_damping: ALWAYS,
    FakeGuadalupe: ALWAYS, FakeKolkata: ALWAYS, FakeMontreal: ALWAYS,
  },
  deutsch_jozsa: {
    depolarizing: ALWAYS, bit_flip: ALWAYS, phase_flip: ALWAYS, amplitude_damping: ALWAYS,
    FakeGuadalupe: ALWAYS, FakeKolkata: ALWAYS, FakeMontreal: ALWAYS,
  },
  deutsch_jozsa_balanced: {
    depolarizing: ALWAYS, bit_flip: ALWAYS, phase_flip: ALWAYS, amplitude_damping: ALWAYS,
    FakeGuadalupe: ALWAYS, FakeKolkata: ALWAYS, FakeMontreal: ALWAYS,
  },
  qft: {
    depolarizing: r(18, 51), bit_flip: r(9, 25), phase_flip: r(12, 34), amplitude_damping: r(18, 46),
    FakeGuadalupe: r(10, 27), FakeKolkata: r(12, 34), FakeMontreal: r(15, 36),
  },
  qpe: {
    depolarizing: r(37, 95), bit_flip: r(19, 55), phase_flip: r(26, 63), amplitude_damping: r(33, 77),
    FakeGuadalupe: r(18, 52), FakeKolkata: r(29, 84), FakeMontreal: r(26, 76),
  },
  simon: {
    depolarizing: ALWAYS, bit_flip: ALWAYS, phase_flip: r(78, 100), amplitude_damping: ALWAYS,
    FakeGuadalupe: ALWAYS, FakeKolkata: ALWAYS, FakeMontreal: ALWAYS,
  },
}

/** The measured range for this algorithm and noise setting, or null if it was not measured. */
export function passRange(row: TableRow, setting: NoiseSetting): PassRange | null {
  return NOISE_TABLE[row][setting] ?? null
}

/** The table row for an algorithm (Deutsch-Jozsa's balanced oracle has its own row). */
export function rowFor(algorithm: AlgorithmId, balancedOracle: boolean): TableRow {
  return algorithm === 'deutsch_jozsa' && balancedOracle ? 'deutsch_jozsa_balanced' : algorithm
}

/** What the experiment says will happen at this slider value. */
export type Expectation = 'pass' | 'recover' | 'fail'

export function expectation(range: PassRange, slider: number): Expectation {
  if (slider <= range.without) return 'pass'
  if (slider <= range.withZne) return 'recover'
  return 'fail'
}
