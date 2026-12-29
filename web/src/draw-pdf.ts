// Draws a PDF as one picture. Only the owner's browser loads this, when they upload a resume.
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = worker;

const WIDTH = 1548;
const MAX_PAGES = 4; // phones refuse to draw much larger pictures

/** The pages, one under another. WebP where the browser can make it, otherwise JPEG. */
export async function drawPdf(file: Blob): Promise<Blob> {
  const loading = getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const pdf = await loading.promise.catch((e: Error) => {
      throw new Error(e.name === 'PasswordException' ? 'That PDF needs a password. Upload one without.' : 'That file could not be read as a PDF.');
    });
    const pages: HTMLCanvasElement[] = [];
    for (let i = 1; i <= Math.min(pdf.numPages, MAX_PAGES); i++) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: WIDTH / page.getViewport({ scale: 1 }).width });
      const canvas = blank(Math.round(viewport.height));
      await page.render({ canvas, viewport }).promise;
      pages.push(canvas);
    }
    const all = blank(pages.reduce((sum, p) => sum + p.height, 0));
    const pen = all.getContext('2d')!;
    let y = 0;
    for (const p of pages) { pen.drawImage(p, 0, y); y += p.height; }
    const webp = await save(all, 'image/webp');
    return webp.type === 'image/webp' ? webp : await save(all, 'image/jpeg');
  } finally { await loading.destroy(); }
}

const blank = (height: number) => Object.assign(document.createElement('canvas'), { width: WIDTH, height });
const save = (canvas: HTMLCanvasElement, type: string) => new Promise<Blob>((done, fail) =>
  canvas.toBlob((b) => (b ? done(b) : fail(new Error('This browser could not draw the preview. Try another one.'))), type, 0.88));
