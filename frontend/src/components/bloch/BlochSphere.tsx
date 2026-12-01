// One 3D Bloch sphere drawn with react-plotly.js (Member 3).
// The Plot component is loaded lazily, so Plotly only loads when the Bloch tab opens.
import { lazy, Suspense } from 'react'
import type { ComponentType } from 'react'
import type { BlochVector } from '../../api/types'
import Loading from '../ui/Loading'

const STEPS = 24

// Vite sometimes wraps this CommonJS package one level deeper, so check both places.
const Plot = lazy(() =>
  import('react-plotly.js').then((module) => ({
    default: (module.default.default ?? module.default) as ComponentType<Record<string, unknown>>,
  })),
)

interface Props {
  vector: BlochVector
  /** A hex colour like '#790d16'. Plotly cannot read CSS variables. */
  color: string
  title: string
}

// The grid of points that makes the sphere surface. Built once.
function makeSurface() {
  const xs: number[][] = []
  const ys: number[][] = []
  const zs: number[][] = []
  for (let i = 0; i <= STEPS; i++) {
    const theta = (Math.PI * i) / STEPS
    const xRow: number[] = []
    const yRow: number[] = []
    const zRow: number[] = []
    for (let j = 0; j <= STEPS; j++) {
      const phi = (2 * Math.PI * j) / STEPS
      xRow.push(Math.sin(theta) * Math.cos(phi))
      yRow.push(Math.sin(theta) * Math.sin(phi))
      zRow.push(Math.cos(theta))
    }
    xs.push(xRow)
    ys.push(yRow)
    zs.push(zRow)
  }
  return { xs, ys, zs }
}

const SURFACE = makeSurface()

const HIDDEN_AXIS = {
  range: [-1.3, 1.3],
  showticklabels: false,
  showgrid: false,
  zeroline: false,
  showbackground: false,
  title: '',
}

export default function BlochSphere({ vector, color, title }: Props) {
  const data = [
    // The sphere, see-through.
    {
      type: 'surface',
      x: SURFACE.xs,
      y: SURFACE.ys,
      z: SURFACE.zs,
      opacity: 0.15,
      showscale: false,
      colorscale: [[0, '#cfd6e0'], [1, '#cfd6e0']],
      hoverinfo: 'skip',
    },
    // The three axes.
    { type: 'scatter3d', mode: 'lines', x: [-1, 1], y: [0, 0], z: [0, 0], line: { color: '#9ca3af', width: 2 }, hoverinfo: 'skip' },
    { type: 'scatter3d', mode: 'lines', x: [0, 0], y: [-1, 1], z: [0, 0], line: { color: '#9ca3af', width: 2 }, hoverinfo: 'skip' },
    { type: 'scatter3d', mode: 'lines', x: [0, 0], y: [0, 0], z: [-1, 1], line: { color: '#9ca3af', width: 2 }, hoverinfo: 'skip' },
    // The axis names.
    {
      type: 'scatter3d',
      mode: 'text',
      x: [1.2, 0, 0, 0],
      y: [0, 1.2, 0, 0],
      z: [0, 0, 1.2, -1.2],
      text: ['x', 'y', '|0⟩', '|1⟩'],
      textfont: { size: 12, color: '#6b7280' },
      hoverinfo: 'skip',
    },
    // The arrow: a line from the centre to the tip.
    {
      type: 'scatter3d',
      mode: 'lines+markers',
      x: [0, vector.x],
      y: [0, vector.y],
      z: [0, vector.z],
      line: { color: color, width: 7 },
      marker: { color: color, size: [0, 6] },
      hovertemplate: 'x %{x:.2f}<br>y %{y:.2f}<br>z %{z:.2f}<extra></extra>',
    },
  ]

  const layout = {
    showlegend: false,
    margin: { l: 0, r: 0, t: 0, b: 0 },
    paper_bgcolor: 'rgba(0,0,0,0)',
    // Plotly also draws flat x and y axes unless they are hidden.
    xaxis: { visible: false },
    yaxis: { visible: false },
    scene: {
      xaxis: HIDDEN_AXIS,
      yaxis: HIDDEN_AXIS,
      zaxis: HIDDEN_AXIS,
      aspectmode: 'cube',
      camera: { eye: { x: 1.15, y: 1.15, z: 0.75 } },
    },
  }

  const length = Math.sqrt(vector.x * vector.x + vector.y * vector.y + vector.z * vector.z)

  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontWeight: 600, color: 'var(--ink)', fontSize: 14 }}>{title}</div>
      <Suspense fallback={<div style={{ height: 260 }}><Loading text="Loading 3D view..." /></div>}>
        <Plot
          data={data}
          layout={layout}
          config={{ displayModeBar: false, responsive: true }}
          useResizeHandler
          style={{ width: '100%', height: 260 }}
        />
      </Suspense>
      <div style={{ fontSize: 13, color: 'var(--muted)' }}>Arrow length: {length.toFixed(2)} (1 = pure). Drag to rotate.</div>
    </div>
  )
}