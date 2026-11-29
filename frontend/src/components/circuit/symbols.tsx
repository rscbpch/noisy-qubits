// The basic shapes that gates are made of.

/** The vertical line joining the qubits of one gate. */
export function Link({ x, from, to }: { x: number; from: number; to: number }) {
  return <line className="gate-link" x1={x} x2={x} y1={from} y2={to} />
}

export function ControlDot({ x, y }: { x: number; y: number }) {
  return <circle className="gate-dot" cx={x} cy={y} r={4.5} />
}

/** The circled plus on the target of CX, CCX and MCX. */
export function TargetPlus({ x, y }: { x: number; y: number }) {
  return (
    <g className="gate-target">
      <circle cx={x} cy={y} r={11} />
      <path d={`M${x - 11} ${y}H${x + 11}M${x} ${y - 11}V${y + 11}`} />
    </g>
  )
}

/** One end of a SWAP. */
export function Cross({ x, y }: { x: number; y: number }) {
  return <path className="gate-cross" d={`M${x - 6} ${y - 6}l12 12M${x + 6} ${y - 6}l-12 12`} />
}

interface BoxProps {
  x: number
  y: number
  width: number
  height: number
  name: string
  angle?: string
}

export function GateBox({ x, y, width, height, name, angle }: BoxProps) {
  return (
    <g className="gate-box">
      <rect x={x - width / 2} y={y - height / 2} width={width} height={height} rx={5} />
      <text x={x} y={angle === undefined ? y : y - 5}>{name}</text>
      {angle !== undefined && <text className="gate-angle" x={x} y={y + 8}>{angle}</text>}
    </g>
  )
}

export function Meter({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g className="gate-meter">
      <rect x={x - size / 2} y={y - size / 2} width={size} height={size} rx={5} />
      <path d={`M${x - 8} ${y + 5}A8 8 0 0 1 ${x + 8} ${y + 5}M${x} ${y + 5}l6 -11`} />
    </g>
  )
}
