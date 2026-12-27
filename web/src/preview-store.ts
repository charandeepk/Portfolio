// Stands in for the API in the shareable preview, which has no server. Changes stay in this browser.
import type { Project, ProjectInput, Store } from './store';

const KEY = 'portfolio-preview-projects';
const seed: Project[] = [
  {
    id: 'fraud', name: 'Financial fraud detection', period: 'Mar – Apr 2025', visual: 'smote', published: true, repoUrl: null, liveUrl: null,
    summary: 'A supervised model that flags fraudulent transactions in a heavily imbalanced dataset. SMOTE balances the classes, XGBoost and Logistic Regression do the scoring, and SHAP explains each decision. Served through Streamlit in Docker.',
    stack: ['Python', 'XGBoost', 'SMOTE', 'SHAP', 'Streamlit', 'Docker'],
  },
  {
    id: 'disease', name: 'Early disease prediction', period: 'Feb – May 2025', visual: 'shap', published: true, repoUrl: null, liveUrl: null,
    summary: 'Random Forest and Logistic Regression models for early prediction of heart disease and diabetes, built during an internship at Prinston Smart Technologies. An interactive app shows which factors drove each result.',
    stack: ['Python', 'Scikit-learn', 'Pandas', 'SHAP', 'Streamlit', 'Docker'],
  },
];

let owner = true;
let projects = seed;
try { projects = JSON.parse(localStorage.getItem(KEY) ?? '') as Project[]; } catch { /* first visit, or storage is off */ }
const keep = (next: Project[]) => {
  projects = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage is off: changes last until reload */ }
};

export const previewStore: Store = {
  session: async () => ({ owner, canSignIn: true }),
  signIn: async () => { owner = true; },
  signOut: async () => { owner = false; },
  list: async () => projects.filter((p) => p.published || owner),
  add: async (p: ProjectInput) => keep([...projects, { ...p, id: Math.random().toString(36).slice(2) }]),
  update: async (id, p) => keep(projects.map((x) => (x.id === id ? { ...p, id } : x))),
  remove: async (id) => keep(projects.filter((x) => x.id !== id)),
  reorder: async (ids) => keep(ids.map((id) => projects.find((p) => p.id === id)!)),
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
