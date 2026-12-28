import { ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

export interface ProjectInput {
  name: string; summary: string; stack: string[]; period: string;
  repoUrl: string | null; liveUrl: string | null; visual: string; published: boolean;
}
type Imported = Partial<ProjectInput> & { note?: string };
interface SaveError { message?: string; errors?: Record<string, string[]> }

const https = (c: AbstractControl<string>) => {
  if (!c.value.trim()) return null;
  try { return new URL(c.value.trim()).protocol === 'https:' ? null : { https: true }; } catch { return { https: true }; }
};
const filled = (c: AbstractControl<string>) => (c.value.trim() ? null : { required: true });

@Component({
  selector: 'project-editor',
  imports: [ReactiveFormsModule],
  templateUrl: './project-editor.html',
  styleUrl: './project-editor.css',
  encapsulation: ViewEncapsulation.ShadowDom,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectEditor {
  /** The project to edit, or null for a new one. */
  readonly project = input<ProjectInput | null>(null);
  readonly importRepo = input<(url: string) => Promise<Imported>>();
  readonly save = input<(project: ProjectInput) => Promise<void>>();
  readonly closed = output<void>();

  private readonly fb = inject(NonNullableFormBuilder);
  private readonly tagBox = viewChild.required<ElementRef<HTMLInputElement>>('tagBox');

  readonly form = this.fb.group({
    repoUrl: ['', [https, Validators.maxLength(300)]],
    name: ['', [filled, Validators.maxLength(80)]],
    summary: ['', [filled, Validators.maxLength(400)]],
    period: ['', Validators.maxLength(40)],
    liveUrl: ['', [https, Validators.maxLength(300)]],
    visual: 'auto',
    published: true,
  });
  readonly stack = signal<string[]>([]);
  readonly busy = signal<'' | 'import' | 'save'>('');
  readonly message = signal('');
  readonly serverErrors = signal<Record<string, string[]>>({});

  constructor() {
    effect(() => {
      const p = this.project();
      this.form.reset();
      if (p) this.form.patchValue({ ...p, repoUrl: p.repoUrl ?? '', liveUrl: p.liveUrl ?? '' });
      this.stack.set(p ? [...p.stack] : []);
      this.message.set('');
      this.serverErrors.set({});
    });
  }

  error(field: 'repoUrl' | 'name' | 'summary' | 'period' | 'liveUrl'): string {
    const server = this.serverErrors()[field]?.[0];
    if (server) return server;
    const c = this.form.controls[field];
    if (!c.touched || c.valid) return '';
    if (c.hasError('required')) return field === 'name' ? 'Give the project a name.' : 'Say what the project does.';
    if (c.hasError('https')) return 'Use a full https:// link.';
    return `Keep this under ${c.getError('maxlength').requiredLength} characters.`;
  }

  addTag() {
    const box = this.tagBox().nativeElement;
    const tags = box.value.split(',').map((t) => t.trim().slice(0, 30)).filter(Boolean);
    if (!tags.length) return;
    this.stack.update((s) => [...new Set([...s, ...tags])].slice(0, 10));
    box.value = '';
  }
  /** A comma finishes a technology, typed or pasted. An Angular handler must not return false here: that cancels the key. */
  splitTags(): void { if (this.tagBox().nativeElement.value.includes(',')) this.addTag(); }
  hasLive(): boolean { const c = this.form.controls.liveUrl; return c.valid && c.value.trim() !== ''; }
  setPicture(picture: string): void {
    const original = this.project()?.visual;
    this.form.controls.visual.setValue(picture === 'drawing' ? 'drawing' : original && original !== 'drawing' ? original : 'auto');
  }
  removeTag(tag: string) { this.stack.update((s) => s.filter((t) => t !== tag)); }

  async fill() {
    const url = this.form.controls.repoUrl.value.trim();
    if (!url || this.busy()) return;
    this.busy.set('import');
    this.message.set('');
    try {
      const { note, stack, ...found } = await this.importRepo()!(url);
      const keep = this.form.getRawValue();
      this.form.patchValue({
        repoUrl: found.repoUrl ?? url,
        name: found.name || keep.name,
        summary: found.summary || keep.summary,
        period: found.period || keep.period,
        liveUrl: found.liveUrl || keep.liveUrl,
      });
      if (stack?.length) this.stack.set(stack);
      this.message.set(note ?? (found.summary ? 'Filled in from GitHub. Check it and save.' : 'Filled in from GitHub, which has no description for it. Add a summary.'));
    } catch (e) {
      this.message.set((e as SaveError).message ?? 'That link could not be read.');
    } finally { this.busy.set(''); }
  }

  async submit() {
    this.addTag();
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set('save');
    this.message.set('');
    this.serverErrors.set({});
    const v = this.form.getRawValue();
    try {
      await this.save()!({ ...v, stack: this.stack(), repoUrl: v.repoUrl.trim() || null, liveUrl: v.liveUrl.trim() || null });
      this.closed.emit();
    } catch (e) {
      const { message, errors } = e as SaveError;
      this.serverErrors.set(errors ?? {});
      this.message.set(message ?? 'The project was not saved. Try again.');
    } finally { this.busy.set(''); }
  }
}
