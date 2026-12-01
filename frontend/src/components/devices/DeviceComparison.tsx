// The chart is a pure function of its props: change a prop, the bars move.
import { formatPercent, niceScale } from "./scale";
import "./DeviceComparison.css";

export type Status = "PASS" | "RECOVERED" | "FAIL";

export interface Bar {
  id: string;
  label: string;        
  score: number | null;  
  status?: Status;        
  error?: string;         
}

export interface DeviceComparisonProps {
  bars: Bar[];
  passLine?: number;
  baseline?: number;
  autoscale?: boolean;
  loading?: boolean;
  subtitle?: string;
  footnote?: string;
  /** Shorter bars and smaller text, for a half-width column. */
  compact?: boolean;
}

export default function DeviceComparison({
  bars,
  passLine = 0.5,
  baseline = 0,
  autoscale = false,
  loading = false,
  subtitle = "Same algorithm, same noise slider, different fake devices.",
  footnote = "Devices differ because of their calibrated error rates and because mapping the circuit onto their qubit layout adds SWAP gates.",
  compact = false,
}: DeviceComparisonProps) {
  const scores = bars.map((b) => b.score).filter((s): s is number => s !== null);
  const scale = niceScale(Math.max(0, passLine, baseline, ...scores), autoscale);
  const pos = (v: number) => `${(Math.min(Math.max(v, 0), scale.max) / scale.max) * 100}%`;

  return (
    <figure
      className={`dc${compact ? " dc--compact" : ""}${loading ? " dc--loading" : ""}`}
      style={{ "--n": Math.max(bars.length, 1) } as React.CSSProperties}
      aria-busy={loading}
    >
      {subtitle && <p className="dc__sub">{subtitle}</p>}

      <div className="dc__chart">
        <div className="dc__yaxis" aria-hidden="true">
          {scale.ticks.map((t) => (
            <span key={t} className="dc__tick" style={{ "--pos": pos(t) } as React.CSSProperties}>
              {scale.format(t)}
            </span>
          ))}
        </div>

        <div className="dc__plot">
          {scale.ticks.map((t) => (
            <i key={t} className="dc__grid" style={{ "--pos": pos(t) } as React.CSSProperties} />
          ))}
          <i className="dc__line dc__line--pass" style={{ "--pos": pos(passLine) } as React.CSSProperties} />
          <i className="dc__line dc__line--base" style={{ "--pos": pos(baseline) } as React.CSSProperties} />

          <div className="dc__cols">
            {bars.map((b) => {
              const has = b.score !== null;
              const pass = b.status ? b.status !== "FAIL" : has && b.score! >= passLine;
              const kind = b.status === "RECOVERED" ? "recovered" : pass ? "pass" : "fail";
              const text = has ? formatPercent(b.score!) : "—";
              return (
                <div key={b.id} className="dc__col" title={b.error ?? `${b.label}: ${text}`}>
                  <div
                    className={`dc__bar dc__bar--${kind}`}
                    style={{ "--h": has ? pos(b.score!) : "0%" } as React.CSSProperties}
                    role="img"
                    aria-label={`${b.label}: ${b.error ?? text}`}
                  >
                    <span className="dc__val">{text}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="dc__xlabels">
          {bars.map((b) => (
            <span key={b.id} className="dc__xlabel">
              {b.label}
              {b.error && <small className="dc__err">{b.error}</small>}
            </span>
          ))}
        </div>
      </div>

      <ul className="dc__legend">
        <li><i className="dc__key dc__key--pass" /> Pass line ({formatPercent(passLine)})</li>
        <li><i className="dc__key dc__key--base" /> Classical baseline ({formatPercent(baseline)})</li>
      </ul>
      {footnote && <figcaption className="dc__foot">{footnote}</figcaption>}
    </figure>
  );
}