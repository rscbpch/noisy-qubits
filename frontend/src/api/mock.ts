// FAKE data so the website can be built before the API exists.
// No simulation happens here: the numbers only show what the layout looks like.
import { sliderLabel } from '../lib/sliderLabel'
import type { RunRequest, RunResponse, Verdict, ZneData } from './types'

/**
 * Fake ZNE (Member 5): scores at noise x1, x2, x3 that decay with the noise,
 * fitted the same way as extrapolate() in mitigation/zne.py (a straight line
 * through log(score), read at 0, clipped to 0..1, 31 curve points).
 */
function mockZne(raw: number, shots: number): ZneData {
  const factors = [1, 2, 3]
  const wobble = [1, 0.96, 1.05] // stands in for shot noise
  const scores = factors.map((f, i) => Math.min(1, raw ** f * 1.15 ** (f - 1) * wobble[i]))
  const logs = scores.map((v) => Math.log(Math.max(v, 1e-9)))
  const mean = (a: number[]) => a.reduce((t, v) => t + v, 0) / a.length
  const mx = mean(factors)
  const my = mean(logs)
  const slope = factors.reduce((t, f, i) => t + (f - mx) * (logs[i] - my), 0) /
    factors.reduce((t, f) => t + (f - mx) ** 2, 0)
  const at = (f: number) => Math.min(1, Math.max(0, Math.exp(my + slope * (f - mx))))
  const curve: [number, number][] = Array.from({ length: 31 }, (_, i) => [(i * 3) / 30, at((i * 3) / 30)])
  return {
    factors, scores, raw, mitigated: at(0), method: 'exponential', curve,
    // As in zne(): not trusted when the lowest score is under 10 shots' worth.
    reliable: Math.min(...scores) * shots >= 10,
  }
}

/** The classical baselines, as in the Python modules. */
function baselineFor(params: RunRequest['params']): number {
  switch (params.algorithm) {
    case 'qft': return 1 / 2 ** params.nQubits
    case 'qpe': return 1 / 2 ** (params.nQubits - 1)
    case 'superposition': return 0 // placeholder in superposition.py
    default: return 0.5 // Deutsch-Jozsa and Simon's
  }
}

const MOCK_DEVICE_NOISE: Record<string, number> = {
  FakeGuadalupe: 1.3,
  FakeKolkata: 2.2,
  FakeMontreal: 3.5,
}

export async function mockRun(request: RunRequest): Promise<RunResponse> {
  await new Promise((resolve) => setTimeout(resolve, 400))

  const { params, slider } = request
  const noise = request.mode === 'device' ? MOCK_DEVICE_NOISE[request.device ?? ''] ?? 1 : 1
  const score = Math.exp((-slider * noise) / 40)
  // Pass line: 50% of an ideal score of 1, or 75% for Simon's.
  const passLine = params.algorithm === 'simon' ? 0.75 : 0.5
  // Test flow: ZNE runs only when the raw test fails. An untrusted fit is a FAIL.
  const mitigation = request.zne && score < passLine ? mockZne(score, request.shots) : null
  let verdict: Verdict = score >= passLine ? 'PASS' : 'FAIL'
  if (mitigation && mitigation.reliable && mitigation.mitigated >= passLine) verdict = 'RECOVERED'

  return {
    circuit: { numQubits: 0, ops: [] },
    sliderLabel: sliderLabel(request.mode, slider),
    shots: request.shots,
    counts: {},
    idealScore: 1,
    score,
    baseline: baselineFor(params),
    passLine,
    verdict,
    // Filled only when ZNE ran, which is when the raw test failed.
    mitigation,
    perQubit: [],
    bloch: [],
    oracle: mockOracle(params),
  }
}

/** Deutsch-Jozsa's oracle, echoed back as the API does. */
function mockOracle(params: RunRequest['params']): RunResponse['oracle'] {
  if (params.algorithm !== 'deutsch_jozsa') return null
  if (params.truthTable) {
    const constant = new Set(params.truthTable).size === 1
    return { expected: constant ? 'constant' : 'balanced', kind: 'typed' }
  }
  if (params.oracle !== 'balanced') return { expected: 'constant', kind: params.oracle }
  return { expected: 'balanced', kind: 'balanced', ...(params.mask !== undefined && { mask: params.mask }) }
}
