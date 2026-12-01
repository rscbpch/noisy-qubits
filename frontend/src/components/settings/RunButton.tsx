import Button from '../ui/Button'
import { Spinner } from '../ui/Loading'
import './RunButton.css'

interface Props {
  label: string
  running: boolean
  disabled: boolean
}

export default function RunButton({ label, running, disabled }: Props) {
  return (
    <div className="run">
      <Button variant="primary" type="submit" disabled={disabled || running}>
        {running ? <><Spinner /> Running...</> : label}
      </Button>
      <div className={running ? 'progress progress-running' : 'progress'} aria-hidden="true"><i /></div>
    </div>
  )
}
