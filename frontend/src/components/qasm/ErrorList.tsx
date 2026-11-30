// Problems in typed text, with line numbers. The QASM import will use it too.
import type { ValidationError } from '../../api/types'
import './qasm.css'

export default function ErrorList({ id, errors }: { id: string; errors: ValidationError[] }) {
  return (
    // Always on the page, so screen readers announce errors when they appear.
    <ul id={id} className="error-list" aria-live="polite">
      {errors.map((error, index) => (
        <li key={index} className="error">
          {error.line === null ? '' : `Line ${error.line}: `}{error.message}
        </li>
      ))}
    </ul>
  )
}
