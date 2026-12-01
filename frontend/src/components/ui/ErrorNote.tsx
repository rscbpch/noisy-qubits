// An error from the API. Server problems (asleep, busy, too slow) are shown in amber
// with a heading that says the input is fine; anything else is a normal red error.
import { isServerProblem } from '../../api/client'
import './ErrorNote.css'

export default function ErrorNote({ message }: { message: string }) {
  if (!isServerProblem(message)) return <p className="error-note" role="alert">{message}</p>
  return (
    <div className="error-note error-note-server" role="alert">
      <b>Server busy: please try again later</b>
      <span>{message}</span>
    </div>
  )
}
