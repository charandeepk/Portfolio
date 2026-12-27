import { useEffect, useRef, useState } from 'react';
import { layers, person } from './content';
import type { Machine } from './machine';
import { isPreview, store } from './store';

export function Hero() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const machine = useRef<Machine>(undefined);
  const labels = useRef<(HTMLLIElement | null)[]>([]);
  const [open, setOpen] = useState(-1);
  const [failed, setFailed] = useState(false);
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let gone = false;
    // three.js is the largest download, so it arrives after the words are on screen.
    import('./machine').then(({ createMachine }) => {
      if (gone) return;
      machine.current = createMachine(canvas.current!, (points) => points.forEach((p, i) => {
        const s = labels.current[i]?.style;
        s?.setProperty('--x', `${p.x}px`);
        s?.setProperty('--y', `${p.y}px`);
      }));
    }).catch(() => setFailed(true)); // no WebGL: the labels still carry the content
    return () => { gone = true; machine.current?.dispose(); machine.current = undefined; };
  }, []);

  const choose = (i: number) => { const next = i === open ? -1 : i; setOpen(next); machine.current?.focus(next); };

  async function send() {
    setBusy(true);
    setResult('Sending…');
    const start = performance.now();
    const waking = setTimeout(() => setResult('Waking the server. It sleeps when nobody visits, so this can take a minute.'), 3000);
    const answer = store.session().then(
      () => isPreview
        ? 'This preview has no server. On the live site this times a real request.'
        : `The .NET API answered in ${Math.round(performance.now() - start)} ms.`,
      () => 'The API did not answer.',
    );
    const [text] = await Promise.all([answer, machine.current?.pulse()]);
    clearTimeout(waking);
    setResult(text);
    setBusy(false);
  }

  return (
    <section className="hero" id="top">
      <nav aria-label="Main">
        <a className="mark" href="#top">{person.name}</a>
        <a href="#work">Work</a><a href="#projects">Projects</a><a href="#contact">Contact</a>
      </nav>
      <div className="intro">
        <h1>Full stack developer, from the screen to the server</h1>
        <p>I’m {person.name}. I build and run web applications with React, Angular, ASP.NET Core and Azure, and support production releases every week at Kaplan in Bangalore.</p>
        <p className="actions"><a className="button" href="#projects">See projects</a><a className="button line" href="#contact">Get in touch</a></p>
      </div>
      <div className={failed ? 'stage flat' : 'stage'}>
        <canvas ref={canvas} role="img" aria-label="A model of a web application as four stacked layers: a screen, a circuit board, storage discs and a finned base." />
        <ul>
          {layers.map((l, i) => (
            <li key={l.name} ref={(el) => { labels.current[i] = el; }}>
              <button aria-pressed={open === i} onClick={() => choose(i)}><b>{l.name}</b><span>{l.tools}</span></button>
            </li>
          ))}
        </ul>
        <div className="trace">
          <button className="button" onClick={send} disabled={busy}>Send a request through it</button>
          <p role="status">{result}</p>
        </div>
      </div>
    </section>
  );
}
