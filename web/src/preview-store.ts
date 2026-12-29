// Stands in for the API in the shareable preview, which has no server. Changes stay in this browser.
import { starter } from './starter';
import { resume } from './content';
import type { Project, ProjectInput, ResumeFiles, Store } from './store';

const KEY = 'portfolio-preview-projects';

let owner = true;
let projects = starter;
let files: ResumeFiles | null = resume; // an uploaded resume lasts until reload
try { projects = JSON.parse(localStorage.getItem(KEY) ?? '') as Project[]; } catch { /* first visit, or storage is off */ }
const keep = (next: Project[]) => {
  projects = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage is off: changes last until reload */ }
};

export const previewStore: Store = {
  session: async () => ({ owner, canSignIn: true }),
  signIn: async () => { owner = true; },
  signOut: async () => { owner = false; },
  list: async () => projects.filter((p) => p.published),
  latest: async () => projects.filter((p) => p.published),
  listAll: async () => projects,
  add: async (p: ProjectInput) => keep([...projects, { ...p, id: Math.random().toString(36).slice(2) }]),
  update: async (id, p) => keep(projects.map((x) => (x.id === id ? { ...p, id } : x))),
  remove: async (id) => keep(projects.filter((x) => x.id !== id)),
  reorder: async (ids) => keep(ids.map((id) => projects.find((p) => p.id === id)!)),
  resume: async () => files,
  latestResume: async () => files,
  uploadResume: async (pdf, image) => (files = { pdf: URL.createObjectURL(pdf), image: URL.createObjectURL(image) }),
  removeResume: async () => (files = null),
  importRepo: async (url) => {
    const m = /github\.com\/([\w-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#]|$)/.exec(url);
    if (!m) throw new Error("That isn't a GitHub repository link.");
    const name = m[2].replace(/[-_]/g, ' ');
    return {
      name: name[0].toUpperCase() + name.slice(1), repoUrl: `https://github.com/${m[1]}/${m[2]}`,
      note: 'The preview can only read the name from the link. The live site also fills in the summary, technologies and year.',
    };
  },
};
