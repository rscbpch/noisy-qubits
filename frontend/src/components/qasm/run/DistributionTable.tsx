// Ideal and noisy share of the most important outcomes, side by side.
import type { OutcomeRow } from '../../../lib/distribution'
import { percent } from '../../../lib/format'

function Bar({ value, color }: { value: number; color: string }) {
  return (
    <div className="share">
      <div className="share-track"><i style={{ width: `${value * 100}%`, background: color }} /></div>
      <span>{percent(value)}</span>
    </div>
  )
}

export default function DistributionTable({ rows, expected }: { rows: OutcomeRow[]; expected?: string }) {
  return (
    <div className="distribution">
      <table>
        <thead>
          <tr><th>Outcome</th><th>Ideal</th><th>Noisy</th></tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.bits}>
              <td className="distribution-bits">
                {row.bits}
                {row.bits === expected && <b> (expected)</b>}
              </td>
              <td><Bar value={row.ideal} color="var(--ideal)" /></td>
              <td><Bar value={row.noisy} color="var(--noisy)" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
