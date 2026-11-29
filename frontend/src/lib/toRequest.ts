import type { NoiseSettings, RunRequest } from '../api/types'
import type { Settings, TargetId } from '../settings'
import { checkParams, checkShots } from './validation'

/** The noise part of the left panel, or null if the shots are invalid. */
export function toNoiseSettings(settings: Settings, target: TargetId = settings.targets[0]): NoiseSettings | null {
  if (checkShots(settings.shots)) return null
  return {
    // Noise type and readout error apply to uniform noise only.
    ...(target === 'uniform'
      ? { mode: 'uniform' as const, noiseType: settings.noiseType, readoutError: settings.readoutError }
      : { mode: 'device' as const, device: target, noiseType: 'depolarizing' as const, readoutError: false }),
    slider: settings.slider,
    shots: Number(settings.shots),
    zne: settings.zne,
  }
}

/** The request the settings describe, or null if an input is invalid. */
export function toRequest(settings: Settings, target: TargetId = settings.targets[0]): RunRequest | null {
  const checked = checkParams(settings)
  const noise = toNoiseSettings(settings, target)
  return checked.ok && noise ? { params: checked.params, ...noise } : null
}
