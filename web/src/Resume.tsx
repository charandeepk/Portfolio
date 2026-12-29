import { useEffect, useRef, useState } from 'react';
import { person } from './content';
import { store, type ResumeFiles } from './store';

/** The resume as a picture, which every phone can show, with the PDF to download or open. The owner can replace or remove it here. */
export function Resume({ files, owner, changed, close }: {
  /** Undefined until the server has answered, null when there is no resume. */
  files: ResumeFiles | null | undefined; owner: boolean; changed: (files: ResumeFiles | null) => void; close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => { const d = dialog.current!; d.showModal(); return () => d.close(); }, []);

  async function attempt(doing: string, work: () => Promise<ResumeFiles | null>, said: string) {
    setBusy(true);
    setAsking(false);
    setNotice(doing);
    try { changed(await work()); setNotice(said); } catch (e) { setNotice((e as Error).message); }
    setBusy(false);
  }
  const upload = (pdf: File) => attempt('Uploading…', async () => {
    if (pdf.size > 5 * 1024 * 1024) throw new Error('Use a PDF of 5 MB or less.');
    const { drawPdf } = await import('./draw-pdf');
    return store.uploadResume(pdf, await drawPdf(pdf));
  }, 'Uploaded. Visitors now see this version.');

  return (
    <dialog ref={dialog} className="resume" aria-labelledby="resume-title"
      onCancel={(e) => { if (e.target !== e.currentTarget) return; e.preventDefault(); close(); }} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div>
        <header>
          <h2 id="resume-title">Resume</h2>
          {files && <a className="button hot" href={files.pdf} download="Charandeep-K-resume.pdf">Download PDF</a>}
          <button className="close" onClick={close} aria-label="Close the resume"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
        </header>
        {owner && <div className="manage">
          <input ref={picker} type="file" accept="application/pdf,.pdf" hidden aria-label="Resume PDF"
            onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void upload(file); }} />
          {asking
            ? <>
              <p>Remove the resume? Visitors won’t see one until you upload another.</p>
              <button className="button small" autoFocus onClick={() => attempt('Removing…', store.removeResume, 'Removed. Visitors no longer see a resume.')}>Yes, remove it</button>
              <button className="button line small" onClick={() => setAsking(false)}>Keep it</button>
            </>
            : <>
              <button className="button small" disabled={busy} onClick={() => picker.current!.click()}>Upload new version</button>
              {files && <button className="button line small" disabled={busy} onClick={() => { setNotice(''); setAsking(true); }}>Remove</button>}
              <p role="status">{notice || 'PDF, up to 5 MB. It is published exactly as it is.'}</p>
            </>}
        </div>}
        <div className="page">
          {files
            ? <a href={files.pdf} target="_blank" rel="noopener" aria-label="Open the resume PDF in a new tab">
              <img key={files.image} src={files.image} alt={`${person.name}'s resume. The PDF has the same content as text.`} />
            </a>
            : <p>{files === null ? 'There is no resume here right now.' : 'Opening the resume. If the server was asleep, this can take a minute.'}</p>}
        </div>
      </div>
    </dialog>
  );
}
