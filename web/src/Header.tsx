import { useEffect, useState } from 'react';
import { person } from './content';

const links = [['experience', 'Experience'], ['projects', 'Projects'], ['education', 'Education'], ['contact', 'Contact']];

/** The banner that stays at the top of every screen. It marks the section being read. */
export function Header({ showResume }: { showResume?: () => void }) {
  const [here, setHere] = useState('');
  useEffect(() => {
    const update = () => {
      const passed = links.filter(([id]) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < innerHeight * 0.4);
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
      setHere(atEnd ? 'contact' : passed.at(-1)?.[0] ?? '');
    };
    update();
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    return () => { removeEventListener('scroll', update); removeEventListener('resize', update); };
  }, []);
  return (
    <header className="banner" id="top">
      <a className="mark" href="#top" onClick={(e) => { e.preventDefault(); scrollTo({ top: 0 }); history.replaceState(null, '', '#top'); }}>{person.name}</a>
      <nav aria-label="Main">
        {links.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={here === id ? 'location' : undefined}>{label}</a>)}
      </nav>
      {showResume && <button className="button hot small" onClick={showResume}>Resume</button>}
    </header>
  );
}
