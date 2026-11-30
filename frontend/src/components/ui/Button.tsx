import type { ButtonHTMLAttributes } from 'react'
import './Button.css'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary fills its row (the Run button); primary-inline is as wide as its text. */
  variant?: 'primary' | 'primary-inline' | 'secondary'
}

export default function Button({ variant = 'secondary', type = 'button', ...rest }: Props) {
  return <button {...rest} type={type} className={`button button-${variant}`} />
}
