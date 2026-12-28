import { useEffect, useMemo, useRef, useState } from 'react';

type Point = [number, number];
/** A small seeded generator, so a drawing is the same on every visit. */
function seeded(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

/** SMOTE, run in the browser: each new point sits between a rare point and one of its 3 nearest rare neighbours. */
function smote(rare: Point[], count: number, r: () => number): Point[] {
  return Array.from({ length: count }, (_, i) => {
    const a = rare[i % rare.length];
    const near = rare.filter((b) => b !== a).sort((p, q) => Math.hypot(p[0] - a[0], p[1] - a[1]) - Math.hypot(q[0] - a[0], q[1] - a[1]));
    const b = near[Math.floor(r() * 3)], t = r();
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  });
}

function Smote() {
  const [on, setOn] = useState(false);
  const { common, rare, made } = useMemo(() => {
    const r = seeded(11);
    const cloud = (n: number, x: number, y: number, sx: number, sy: number): Point[] =>
      Array.from({ length: n }, () => [Math.min(628, Math.max(12, x + gauss(r) * sx)), Math.min(308, Math.max(12, y + gauss(r) * sy))]);
    const rare = cloud(9, 455, 125, 62, 48);
    return { common: cloud(230, 260, 180, 125, 62), rare, made: smote(rare, 221, r) };
  }, []);
  return (
    <div className="cover smote">
      <svg viewBox="0 0 640 320" preserveAspectRatio="xMidYMid slice" role="img" aria-label={`${common.length} normal transactions and ${on ? common.length : rare.length} fraudulent ones`}>
        {common.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" className="common" />)}
        {made.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" className="made" style={{ opacity: on ? 1 : 0, transitionDelay: `${i * 2}ms` }} />)}
        {rare.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="8" className="rare" />)}
      </svg>
      <div className="control">
        <p><b>{common.length}</b> normal, <b>{on ? common.length : rare.length}</b> fraud <span>Sample data</span></p>
        <button className="button small" aria-pressed={on} onClick={() => setOn(!on)}>{on ? 'Undo SMOTE' : 'Balance with SMOTE'}</button>
      </div>
    </div>
  );
}

function Shap() {
  // Illustrates how a SHAP chart reads. These are not results from the project.
  const bars: [string, number, number][] = [['Blood pressure', 50, 34], ['Cholesterol', 50, 24], ['Age', 50, 15], ['Exercise', 29, 21], ['Resting pulse', 38, 12]];
  return (
    <div className="cover shap">
      <div role="img" aria-label="Example chart: some factors push the predicted risk up, others push it down">
        {bars.map(([name, left, width]) => (
          <p key={name}><span>{name}</span><i><b className={left < 50 ? 'lower' : ''} style={{ left: `${left}%`, width: `${width}%` }} /></i></p>
        ))}
      </div>
      <p className="axis"><span>Lowers risk</span><span>Raises risk</span></p>
      <p className="note">Example of the explanation chart, not patient data</p>
    </div>
  );
}

/** For added projects: a stack of plates whose shape comes from the project's name. */
function Plates({ name }: { name: string }) {
  const plates = useMemo(() => {
    const r = seeded([...name].reduce((h, c) => Math.imul(h, 31) + c.charCodeAt(0), 7));
    const n = 3 + Math.floor(r() * 3), hot = Math.floor(r() * n);
    return Array.from({ length: n }, (_, i) => ({ w: 105 + r() * 80, x: 320 + (r() - 0.5) * 110, y: 275 - i * (100 / (n - 1)), t: 10 + r() * 14, k: i === hot ? 'hot' : r() > 0.5 ? 'pale' : 'dark' }));
  }, [name]);
  return (
    <div className="cover">
      <svg viewBox="0 0 640 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {plates.map(({ w, x, y, t, k }, i) => {
          const h = w * 0.42;
          return (
            <g key={i} className={k}>
              <path className="left" d={`M${x - w} ${y - h}L${x} ${y}v${t}L${x - w} ${y - h + t}z`} />
              <path className="right" d={`M${x + w} ${y - h}L${x} ${y}v${t}L${x + w} ${y - h + t}z`} />
              <path className="top" d={`M${x} ${y - h * 2}L${x + w} ${y - h}L${x} ${y}L${x - w} ${y - h}z`} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** The project's real page, shrunk to fit the card. The visitor's own browser loads it once the card is near the screen. */
function LivePage({ url, name }: { url: string; name: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  // Narrow cards show the page's phone layout, wide ones its desktop layout.
  const page = size.w < 420 ? 390 : 1280;
  const scale = size.w / page;
  return (
    <div className="cover live" ref={box}>
      {!loaded && <Plates name={name} />}
      {size.w > 0 && <iframe src={url} title={`Preview of ${name}`} loading="lazy" tabIndex={-1} aria-hidden="true" sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)} style={{ width: page, height: size.h / scale, transform: `scale(${scale})`, opacity: loaded ? 1 : 0 }} />}
      <a href={url} rel="noopener" aria-label={`Open ${name}`} />
    </div>
  );
}

function elsewhere(url: string) {
  try { return new URL(url).origin !== location.origin; } catch { return false; } // a page can't preview itself
}

export const Cover = ({ visual, name, liveUrl }: { visual: string; name: string; liveUrl: string | null }) =>
  liveUrl && visual !== 'drawing' && elsewhere(liveUrl) ? <LivePage key={liveUrl} url={liveUrl} name={name} />
    : visual === 'smote' ? <Smote /> : visual === 'shap' ? <Shap /> : <Plates name={name} />;
