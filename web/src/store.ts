import { resume } from './content';

export interface ProjectInput {
  name: string; summary: string; stack: string[]; period: string;
  repoUrl: string | null; liveUrl: string | null; visual: string; published: boolean;
}
export interface Project extends ProjectInput { id: string }
export interface Session { owner: boolean; canSignIn: boolean }
/** Where the resume's PDF and its picture are. */
export interface ResumeFiles { pdf: string; image: string }
export type Imported = Partial<ProjectInput> & { note?: string };

export interface Store {
  session(): Promise<Session>;
  signIn(password: string): Promise<void>;
  signOut(): Promise<void>;
  /** What visitors see, at once. It comes from the CDN, so it can be out of date. */
  list(): Promise<Project[]>;
  /** What visitors see, straight from the server. It can take a minute if the server was asleep. */
  latest(): Promise<Project[]>;
  /** Everything, drafts included. Owner only. */
  listAll(): Promise<Project[]>;
  add(p: ProjectInput): Promise<unknown>;
  update(id: string, p: ProjectInput): Promise<unknown>;
  remove(id: string): Promise<unknown>;
  reorder(ids: string[]): Promise<unknown>;
  importRepo(url: string): Promise<Imported>;
  /** The resume visitors see, or null after the owner removed it. From the CDN, so it can be out of date. */
  resume(): Promise<ResumeFiles | null>;
  /** The same, straight from the server. */
  latestResume(): Promise<ResumeFiles | null>;
  uploadResume(pdf: Blob, image: Blob): Promise<ResumeFiles | null>;
  removeResume(): Promise<ResumeFiles | null>;
}

/** An error the page can show, with messages per form field when the server gives them. */
export class StoreError extends Error {
  constructor(message: string, readonly errors?: Record<string, string[]>) { super(message); }
}

async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let r: Response;
  try {
    const json = body !== undefined && !(body instanceof FormData);
    r = await fetch('/api' + path, {
      method,
      headers: json ? { 'Content-Type': 'application/json' } : undefined, // the browser sets it for a form
      body: json ? JSON.stringify(body) : (body as FormData | undefined),
    });
  } catch { throw new StoreError('The server could not be reached. Check your connection and try again.'); }
  const data = r.headers.get('content-type')?.includes('json') ? await r.json() : undefined;
  if (r.ok) return data as T;
  if (data?.errors) throw new StoreError('Some details need fixing.', data.errors);
  if (r.status === 429) throw new StoreError('Too many attempts. Wait a minute and try again.');
  if (r.status === 401 && path !== '/session') throw new StoreError('You have been signed out. Sign in again to save.');
  throw new StoreError(data?.detail ?? 'Something went wrong on the server. Try again.');
}

interface ResumeStatus { state: 'original' | 'removed' | 'uploaded'; version: string | null }
const resumeFiles = ({ state, version }: ResumeStatus): ResumeFiles | null =>
  state === 'removed' ? null : state === 'original' ? resume : { pdf: `/api/resume/${version}/pdf`, image: `/api/resume/${version}/image` };

const server: Store = {
  session: () => call('/session'),
  signIn: (password) => call('/session', 'POST', { password }),
  signOut: () => call('/session', 'DELETE'),
  list: () => call('/projects'),
  latest: () => call<Project[]>('/projects/latest').catch(() => call('/projects')),
  listAll: () => call('/owner/projects'),
  add: (p) => call('/projects', 'POST', p),
  update: (id, p) => call(`/projects/${id}`, 'PUT', p),
  remove: (id) => call(`/projects/${id}`, 'DELETE'),
  reorder: (ids) => call('/projects/order', 'PUT', ids),
  importRepo: (url) => call('/github?url=' + encodeURIComponent(url)),
  resume: () => call<ResumeStatus>('/resume').then(resumeFiles),
  latestResume: () => call<ResumeStatus>('/resume/latest').then(resumeFiles),
  uploadResume: (pdf, image) => {
    const form = new FormData();
    form.append('pdf', pdf, 'resume.pdf');
    form.append('image', image, 'resume');
    return call<ResumeStatus>('/resume', 'PUT', form).then(resumeFiles);
  },
  removeResume: () => call<ResumeStatus>('/resume', 'DELETE').then(resumeFiles),
};

export const isPreview = import.meta.env.MODE === 'preview';
export const store: Store = isPreview ? (await import('./preview-store')).previewStore : server;
