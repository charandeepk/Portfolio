import { useState } from 'react';
import { history, kaplan, ownWork, person, websites } from './content';
import { Hero } from './Hero';
import { Projects } from './Projects';

function Work() {
  return (
    <section className="work" id="work">
      <h2>At Kaplan, I help keep more than twelve enterprise websites running</h2>
      <div className="flow" role="img" aria-label="Content from Contentful passes through REST APIs to a portfolio of more than twelve websites">
        <p><b>Contentful</b>Editors write here</p>
        <i />
        <p className="mid"><b>REST APIs</b>ASP.NET Core on Azure</p>
        <i />
        <div>{Array.from({ length: 12 }, (_, i) => <span key={i} />)}<p><b>12+ websites</b>Built with Angular</p></div>
      </div>
      <div className="own">
        <h3>Features I built, live at Kaplan</h3>
        <dl>{ownWork.features.map((f) => <div key={f.name}><dt>{f.name}</dt><dd>{f.text}</dd>{f.result && <dd className="result">{f.result}</dd>}</div>)}</dl>
        <a className="button hot" href={ownWork.url} rel="noopener">See them on the live page</a>
      </div>
      <div className="sites">
        <h3>Websites I work on</h3>
        <p>The Kaplan team manages these together. I have built features for them and deployed those features to production.</p>
        <ul>{websites.map((w) => (
          <li key={w.school}><b>{w.school}</b><span>{w.links.map(([name, url]) => <a key={url} href={url} rel="noopener">{name}</a>)}</span></li>
        ))}</ul>
      </div>
      <dl className="duties">{kaplan.map((k) => <div key={k.title}><dt>{k.title}</dt><dd>{k.text}</dd></div>)}</dl>
      <p className="award"><b>Star Employee of the Month</b> in the first month on the team, for picking up the codebase quickly and delivering high-quality work.</p>
      <ol className="history">{history.map((h) => <li key={h.what}><span>{h.when}</span><b>{h.what}</b><span>{h.where}</span></li>)}</ol>
    </section>
  );
}

function Built() {
  return (
    <section className="built">
      <h2>This site is a full stack project too</h2>
      <dl>
        <div><dt>React</dt><dd>Draws every page you see, with the 3D model in three.js.</dd></div>
        <div><dt>Angular</dt><dd>Runs the project editor, as a web component that loads only when the owner opens it.</dd></div>
        <div><dt>.NET 10</dt><dd>Serves the site and its API, with sign-in, validation, rate limits and automated tests.</dd></div>
        <div><dt>SQLite</dt><dd>Stores the projects through Entity Framework Core migrations.</dd></div>
      </dl>
    </section>
  );
}

function Contact() {
  const [copied, setCopied] = useState('');
  const copy = () => navigator.clipboard.writeText(person.email).then(() => setCopied('Copied'), () => setCopied('Select the address to copy it'));
  return (
    <section className="contact" id="contact">
      <h2>Hiring a full stack developer?</h2>
      <a className="email" href={`mailto:${person.email}`}>{person.email.split('@')[0]}<wbr />@{person.email.split('@')[1]}</a>
      <p className="actions">
        <button className="button" onClick={copy}>Copy email address</button>
        <a className="button line" href={person.linkedin}>LinkedIn</a>
        {person.github && <a className="button line" href={person.github}>GitHub</a>}
        <span role="status">{copied}</span>
      </p>
      <footer><p>{person.name}, Bangalore, India</p><a href="#top">Back to top</a></footer>
    </section>
  );
}

export const App = () => <><Hero /><main><Work /><Projects /><Built /></main><Contact /></>;
