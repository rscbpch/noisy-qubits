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

/** What was searched for a row, such as "10 qubits, depolarizing, 1024 shots". */
function rowSetup(row: CompareRow): string {
  const noise = row.noiseType.replace('_', '-') + (row.readoutError ? ' + readout' : '')
  const params = row.request.params
  // Simon's uses n input and n output qubits.
  const qubits = params.algorithm === 'simon' ? params.secret.length * 2 : params.nQubits
  return qubits + ' qubits, ' + noise + ', ' + row.request.shots + ' shots'
}

interface Props {
  rows: CompareRow[]
  /** Opens the single-run detail for one algorithm and noise option (plan, Section 9.3). */
  onOpen: (row: CompareRow, column: TargetId) => void
}

export default function CompareGrid({ rows, onOpen }: Props) {
  if (rows.length === 0) {
    return <p className="compare-empty">No rows yet. Set up an algorithm on the left and press Add to the grid.</p>
  }

  const heads: ReactNode[] = [<th key="algorithm">Algorithm</th>]
  for (let i = 0; i < COLUMNS.length; i++) {
    heads.push(<th key={COLUMNS[i]}>{targetLabel(COLUMNS[i])}</th>)
  }

  const body: ReactNode[] = []
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]
    const cells: ReactNode[] = [
      <th key="label" scope="row">
        {algorithmLabel(row.algorithm)}
        <span className="compare-setup">{rowSetup(row)}</span>
      </th>,
    ]
    for (let c = 0; c < COLUMNS.length; c++) {
      const column = COLUMNS[c]
      const cell = row.cells[column]
      cells.push(
        <td key={column} className={cellClass(cell.withZne)}>
          <button type="button" className="compare-open" title={cellTitle(row, column, cell) + '. Click to run it.'}
            onClick={() => onOpen(row, column)}>
            {cellText(cell)}
          </button>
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