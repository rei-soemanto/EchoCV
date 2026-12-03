export function Sparkline({
  values,
  width = 120,
  height = 32,
  max = 100,
  className = "",
}: {
  values: number[];
  width?: number;
  height?: number;
  max?: number;
  className?: string;
}) {
  if (values.length === 0) return null;
  const pad = 3;
  const x = (i: number) => (values.length === 1 ? width / 2 : pad + (i * (width - 2 * pad)) / (values.length - 1));
  const y = (v: number) => pad + (1 - Math.min(max, Math.max(0, v)) / max) * (height - 2 * pad);
  const points = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const last = values.length - 1;
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className={`shrink-0 overflow-visible ${className}`}
    >
      <line x1={pad} x2={width - pad} y1={y(50)} y2={y(50)} className="stroke-border-default" strokeWidth={1} />
      {values.length > 1 && (
        <polyline points={points} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />
      )}
      <circle cx={x(last)} cy={y(values[last])} r={3} fill="currentColor" />
    </svg>
  );
}
