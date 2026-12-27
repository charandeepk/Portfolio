import { useState } from 'react';
import { award, earlier, education, kaplan, ownWork, person } from './content';
import { Header } from './Header';
import { Hero } from './Hero';
import { Projects } from './Projects';
import { Resume } from './Resume';

function Experience() {
  return (
    <section className="experience" id="experience">
      <h2>Experience</h2>
      <article className="job now" id="work">
        <header>
          <p className="when">Sep 2025 – now</p>
          <h3>Software Engineer 1</h3>
          <p className="where">Kaplan</p>
          <p className="praise">Named <b>Star Employee of the Month</b> in the first month on the team, for picking up the codebase quickly and delivering high-quality work.</p>
        </header>
        <div className="detail">
          <p className="lead">I help keep more than twelve enterprise websites running. They are higher education websites that our team manages together. I build features for them and deploy those features to production.</p>
          <div className="own">
            <h4>Features I built, live at Kaplan</h4>
            <dl>{ownWork.features.map((f) => <div key={f.name}><dt>{f.name}</dt><dd>{f.text}</dd>{f.result && <dd className="result">{f.result}</dd>}</div>)}</dl>
          </div>
          <dl className="duties">{kaplan.map((k) => <div key={k.title}><dt>{k.title}</dt><dd>{k.text}</dd></div>)}</dl>
          <div className="flow" role="img" aria-label="Content from Contentful passes through REST APIs to a portfolio of more than twelve websites">
            <p><b>Contentful</b>Editors write here</p>
            <i />
            <p className="mid"><b>REST APIs</b>ASP.NET Core on Azure</p>
            <i />
            <div>{Array.from({ length: 12 }, (_, i) => <span key={i} />)}<p><b>12+ websites</b>Built with Angular</p></div>
          </div>
        </div>
      </article>
      {earlier.map((e) => (
        <article className="job" key={e.id}>
          <header><p className="when">{e.when}</p><h3>{e.what}</h3><p className="where">{e.where}</p></header>
          <div className="detail"><p className="lead">{e.text}</p>{e.link && <p><a href={e.link.href}>{e.link.label}</a></p>}</div>
        </article>
      ))}
    </section>
  );
}

function Award() {
  return (
    <section className="award" aria-labelledby="award-title">
      <svg viewBox="0 0 120 120" aria-hidden="true"><path d="M60 6l16.5 35 38.5 4.700-28.400 26.300 7.500 38L60 91.200 25.900 110l7.500-38L5 45.700 43.500 41z" /></svg>
      <h2 id="award-title">{award.title}</h2>
      <p><b>{award.when}</b>{award.where}</p>
    </section>
  );
}

function Education() {
  return (
    <section className="education" id="education">
      <h2>Education</h2>
      <ul>{education.map((e) => (
        <li key={e.what}><b className="year">{e.year}</b><div><h3>{e.what}</h3><p>{e.where}</p></div><p className="gpa"><b>{e.gpa}</b>GPA</p></li>
      ))}</ul>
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
        <div><dt>.NET 10</dt><dd>Runs the API behind the projects, with sign-in, validation, rate limits and automated tests.</dd></div>
        <div><dt>PostgreSQL</dt><dd>Stores the projects through Entity Framework Core migrations.</dd></div>
      </dl>
    </section>
  );
}

function Contact({ showResume }: { showResume: () => void }) {
  const [copied, setCopied] = useState('');
  const copy = () => navigator.clipboard.writeText(person.email).then(() => setCopied('Copied'), () => setCopied('Select the address to copy it'));
  return (
    <section className="contact" id="contact">
      <h2>Hiring a full stack developer?</h2>
      <a className="email" href={`mailto:${person.email}`}>{person.email.split('@')[0]}<wbr />@{person.email.split('@')[1]}</a>
      <p className="actions">
        <button className="button" onClick={copy}>Copy email address</button>
        <button className="button line" onClick={showResume}>View resume</button>
        <a className="button line" href={person.linkedin}>LinkedIn</a>
        {person.github && <a className="button line" href={person.github}>GitHub</a>}
        <span role="status">{copied}</span>
      </p>
      <footer><p>{person.name}, Bangalore, India</p><a href="#top" onClick={(e) => { e.preventDefault(); scrollTo({ top: 0 }); }}>Back to top</a></footer>
    </section>
  );
}

export function App() {
  const [resume, setResume] = useState(false);
  const show = () => setResume(true);
  return (
    <>
      <Header showResume={show} />
      <Hero showResume={show} />
      <main><Experience /><Award /><Projects /><Education /><Built /></main>
      <Contact showResume={show} />
      {resume && <Resume close={() => setResume(false)} />}
    </>
  );
}
