import { arrayMove } from '@dnd-kit/sortable';
import { useCallback, useEffect, useRef, useState } from 'react';
import { person } from './content';
import { Cover } from './Cover';
import { SortableCard, SortableList } from './Sortable';
import { starter } from './starter';
import { isPreview, store, type Project, type ProjectInput, type Session } from './store';

interface EditorElement extends HTMLElement {
  project: ProjectInput | null;
  importRepo: (url: string) => Promise<unknown>;
  save: (p: ProjectInput) => Promise<void>;
}

/** Holds the Angular editor, <project-editor>, in a side panel. Its code is downloaded on first use. */
function Editor({ project, save, close }: { project: Project | null; save: (p: ProjectInput) => Promise<void>; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    const box = dialog.current!;
    box.showModal();
    let gone = false, element: EditorElement | undefined;
    const url = new URL('studio/editor.js', document.baseURI).href;
    import(/* @vite-ignore */ url).then(() => customElements.whenDefined('project-editor')).then(() => {
      if (gone) return;
      element = document.createElement('project-editor') as EditorElement;
      Object.assign(element, { project, save, importRepo: store.importRepo });
      element.addEventListener('closed', close);
      box.append(element);
      setState('ready');
    }).catch(() => setState('failed'));
    return () => { gone = true; element?.remove(); box.close(); };
  }, []);

  return (
    <dialog ref={dialog} className="drawer" aria-label={project ? 'Edit project' : 'Add a project'} onCancel={(e) => { e.preventDefault(); close(); }}>
      {state !== 'ready' && <div className="wait"><p>{state === 'loading' ? 'Opening the editor…' : 'The editor did not load. Check your connection and try again.'}</p>
        <button className="button" onClick={close}>Close</button></div>}
    </dialog>
  );
}

function SignIn({ done, close }: { done: () => void; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState('');
  useEffect(() => { const d = dialog.current!; d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={dialog} className="signin" aria-labelledby="signin-title" onCancel={(e) => { e.preventDefault(); close(); }}>
      <form onSubmit={async (e) => {
        e.preventDefault();
        setError('');
        try { await store.signIn(String(new FormData(e.currentTarget).get('password'))); done(); } catch (x) { setError((x as Error).message); }
      }}>
        <h2 id="signin-title">Owner sign-in</h2>
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required={!isPreview} />
        <p role="alert">{error || (isPreview ? 'In this preview any password works, even an empty one.' : '')}</p>
        <div><button type="button" className="button line" onClick={close}>Cancel</button><button className="button">Sign in</button></div>
      </form>
    </dialog>
  );
}

export function Projects() {
  const [session, setSession] = useState<Session>({ owner: false, canSignIn: false });
  const [projects, setProjects] = useState<Project[]>();
  const [editing, setEditing] = useState<Project | null | undefined>();
  const [signing, setSigning] = useState(false);
  const [notice, setNotice] = useState('');
  const [undo, setUndo] = useState<{ project: Project; at: number }>();

  const load = useCallback(async () => {
    try {
      const s = await store.session();
      setProjects(s.owner ? await store.listAll() : await store.latest());
      setSession(s);
    } catch (e) { setProjects((old) => old ?? starter); setNotice((e as Error).message); }
  }, []);
  useEffect(() => {
    let settled = false;
    // Visitors get the public list at once. The session answer can take a minute if the server was asleep.
    const show = (list: Project[]) => setProjects((old) => (settled ? old : list));
    const slow = setTimeout(() => show(starter), 1500);
    store.list().then(show, () => show(starter)).finally(() => clearTimeout(slow));
    store.session().then(async (s) => {
      const current = s.owner ? await store.listAll() : await store.latest();
      settled = true;
      setProjects(current);
      setSession(s);
    }).catch(() => { /* a visitor doesn't need to know that sign-in is unavailable */ });
    return () => clearTimeout(slow);
  }, []);

  async function attempt(work: () => Promise<unknown>, said: string) {
    try { await work(); setNotice(said); } catch (e) { setNotice((e as Error).message); }
    await load();
  }
  /** Shows the new order at once, then saves it. Saves run one after another, so quick moves can't overwrite each other. */
  const saves = useRef(Promise.resolve());
  const arrange = (next: Project[]) => {
    setProjects(next);
    setUndo(undefined);
    setNotice('Saving the order…');
    saves.current = saves.current.then(() => store.reorder(next.map((p) => p.id))).then(
      () => setNotice('Order saved.'),
      async (e: Error) => { await load(); setNotice(e.message); },
    );
  };
  const move = (i: number, by: number) => arrange(arrayMove(projects!, i, i + by));
  const remove = (project: Project, at: number) => attempt(async () => { await store.remove(project.id); setUndo({ project, at }); }, `“${project.name}” was deleted.`);
  const restore = () => attempt(async () => {
    const { project: { id: _, ...input }, at } = undo!;
    setUndo(undefined);
    const before = new Set((await store.listAll()).map((p) => p.id));
    await store.add(input);
    const ids = (await store.listAll()).map((p) => p.id);
    const added = ids.find((id) => !before.has(id))!;
    await store.reorder(ids.filter((id) => id !== added).toSpliced(at, 0, added));
  }, 'Restored.');

  return (
    <section className="projects" id="projects">
      <header>
        <h2>Projects</h2>
        <div>
          {person.github && <a className="button line" href={person.github}>GitHub profile</a>}
          {session.owner && <button className="button hot" onClick={() => { setNotice(''); setUndo(undefined); setEditing(null); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg>Add project</button>}
        </div>
      </header>

      {projects?.length === 0 && <p className="empty">No projects are published yet.</p>}
      <SortableList items={projects ?? []} onChange={arrange}><ul className="grid">
        {projects?.map((p, i) => (
          <SortableCard key={p.id} item={p} movable={session.owner && projects.length > 1}>
            <Cover visual={p.visual} name={p.name} liveUrl={p.liveUrl} />
            <div className="text">
              <h3>{p.name}</h3>
              <p className="when">{[p.period, !p.published && 'Hidden from visitors'].filter(Boolean).join(' · ')}</p>
              <p>{p.summary}</p>
              <p className="stack">{p.stack.join(', ')}</p>
              {(p.repoUrl || p.liveUrl) && <p className="links">
                {p.repoUrl && <a href={p.repoUrl} rel="noopener">Code on GitHub</a>}
                {p.liveUrl && <a href={p.liveUrl} rel="noopener">Open it</a>}
              </p>}
            </div>
            {session.owner && <div className="tools">
              <button onClick={() => { setNotice(''); setUndo(undefined); setEditing(p); }} aria-label={`Edit ${p.name}`}>Edit</button>
              <button onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${p.name} earlier`}>Earlier</button>
              <button onClick={() => move(i, 1)} disabled={i === projects.length - 1} aria-label={`Move ${p.name} later`}>Later</button>
              <button onClick={() => remove(p, i)} aria-label={`Delete ${p.name}`}>Delete</button>
            </div>}
          </SortableCard>
        ))}
      </ul></SortableList>

      <footer>
        <p role="status">{notice}{undo && <button className="link" onClick={restore}>Undo</button>}</p>
        {session.owner
          ? <button className="link" onClick={() => attempt(async () => { await saves.current; await store.signOut(); }, '')}>{isPreview ? 'View as a visitor' : 'Sign out'}</button>
          : session.canSignIn && <button className="link" onClick={() => setSigning(true)}>Owner sign-in</button>}
      </footer>

      {editing !== undefined && <Editor project={editing} close={() => setEditing(undefined)} save={async (input) => {
        if (editing) await store.update(editing.id, input); else await store.add(input);
        setNotice(editing ? 'Changes saved.' : `“${input.name}” was added.`);
        await load();
      }} />}
      {signing && <SignIn close={() => setSigning(false)} done={() => { setSigning(false); void load(); }} />}
    </section>
  );
}
