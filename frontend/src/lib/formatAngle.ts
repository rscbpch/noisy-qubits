const DENOMINATORS = [1, 2, 3, 4, 6, 8, 16, 32, 64, 128, 256, 512]

/** Radians as text: Math.PI / 2 -> "π/2". Other values get two decimals. */
export function formatAngle(radians: number): string {
  if (Math.abs(radians) < 1e-12) return '0'
  for (const denominator of DENOMINATORS) {
    const parts = (radians * denominator) / Math.PI
    const numerator = Math.round(parts)
    if (numerator !== 0 && Math.abs(parts - numerator) < 1e-9) {
      const sign = numerator < 0 ? '-' : ''
      const times = Math.abs(numerator) === 1 ? '' : String(Math.abs(numerator))
      return `${sign}${times}π${denominator === 1 ? '' : `/${denominator}`}`
    }
  }
  return radians.toFixed(2)
}
