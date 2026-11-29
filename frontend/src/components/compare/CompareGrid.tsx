// The comparison grid (Member 3): one row per algorithm, one column per noise option.
// Each cell reads "without → with (gain)" and is coloured by the value with ZNE.
import type { ReactNode } from 'react'
import { algorithmLabel } from '../../data/algorithms'
import { targetLabel, type TargetId } from '../../settings'
import { COLUMNS, type Cell, type CompareRow } from './compareData'

// Green above 66, amber 33 to 66, red below 33 (plan, Section 9.3).
function cellClass(withZne: number): string {
  if (withZne > 66) return 'compare-cell compare-cell--good'
  if (withZne >= 33) return 'compare-cell compare-cell--mid'
  return 'compare-cell compare-cell--bad'
}

function cellText(cell: Cell): string {
  const gain = cell.withZne - cell.without
  const gainText = gain > 0 ? '+' + gain : String(gain)
  return cell.without + ' → ' + cell.withZne + ' (' + gainText + ')'
}

function cellTitle(row: CompareRow, column: TargetId, cell: Cell): string {
  const text = 'Highest passing slider: ' + cell.without + ' without ZNE, ' + cell.withZne + ' with ZNE'
  if (column === 'uniform') {
    return text + '. Noise type: ' + row.noiseType + (row.readoutError ? ' + readout error' : '')
  }
  return text
}

export default function CompareGrid({ rows }: { rows: CompareRow[] }) {
  if (rows.length === 0) {
    return <p className="compare-empty">No rows yet. Press Run test and a row is added here.</p>
  }

  const heads: ReactNode[] = [<th key="algorithm">Algorithm</th>]
  for (let i = 0; i < COLUMNS.length; i++) {
    heads.push(<th key={COLUMNS[i]}>{targetLabel(COLUMNS[i])}</th>)
  }

  const body: ReactNode[] = []
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]
    const cells: ReactNode[] = [
      <th key="label" scope="row">{algorithmLabel(row.algorithm)}</th>,
    ]
    for (let c = 0; c < COLUMNS.length; c++) {
      const column = COLUMNS[c]
      const cell = row.cells[column]
      cells.push(
        <td key={column} className={cellClass(cell.withZne)} title={cellTitle(row, column, cell)}>
          {cellText(cell)}
        </td>,
      )
    }
    body.push(<tr key={row.algorithm}>{cells}</tr>)
  }

  return (
    <div className="compare-scroll">
      <table className="compare-table">
        <thead>
          <tr>{heads}</tr>
        </thead>
        <tbody>{body}</tbody>
      </table>
    </div>
  )
}