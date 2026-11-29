// How each gate is drawn, built from the shapes in symbols.tsx.
import { describeOp, gateLabel } from './describeOp'
import { boxWidth, lineY, SIZE } from './geometry'
import type { PlacedGate } from './layout'
import { ControlDot, Cross, GateBox, Link, Meter, TargetPlus } from './symbols'

function Drawing({ gate, x }: { gate: PlacedGate; x: number }) {
  const { op, top, bottom } = gate
  const ys = op.qubits.map(lineY)
  const target = ys[ys.length - 1]
  const controls = ys.slice(0, -1)
  const link = <Link x={x} from={lineY(top)} to={lineY(bottom)} />

  switch (op.name) {
    case 'measure':
      return <Meter x={x} y={ys[0]} size={SIZE.box} />
    case 'cx':
    case 'ccx':
    case 'mcx':
      return (
        <>
          {link}
          {controls.map((y) => <ControlDot key={y} x={x} y={y} />)}
          <TargetPlus x={x} y={target} />
        </>
      )
    case 'cz':
      return <>{link}{ys.map((y) => <ControlDot key={y} x={x} y={y} />)}</>
    case 'swap':
      return <>{link}{ys.map((y) => <Cross key={y} x={x} y={y} />)}</>
    case 'cp':
      return (
        <g className="gate-phase">
          {link}
          <ControlDot x={x} y={controls[0]} />
          <GateBox x={x} y={target} width={boxWidth(gate)} height={SIZE.box} {...gateLabel(op)} />
        </g>
      )
    default:
      return <GateBox x={x} y={ys[0]} width={boxWidth(gate)} height={SIZE.box} {...gateLabel(op)} />
  }
}

export default function GateShape({ gate, x }: { gate: PlacedGate; x: number }) {
  return (
    <g className="gate">
      {/* The browser shows this as a tooltip. */}
      <title>{describeOp(gate.op)}</title>
      <Drawing gate={gate} x={x} />
    </g>
  )
}
