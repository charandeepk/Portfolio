import { useEffect, useRef } from 'react';
import { person, resume } from './content';

/** The resume as a picture, which every phone can show, with the PDF to download or open. */
export function Resume({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = dialog.current!; d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={dialog} className="resume" aria-labelledby="resume-title"
      onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div>
        <header>
          <h2 id="resume-title">Resume</h2>
          <a className="button hot" href={resume.pdf} download>Download PDF</a>
          <button className="close" onClick={close} aria-label="Close the resume"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
        </header>
        <div className="page">
          <a href={resume.pdf} target="_blank" rel="noopener" aria-label="Open the resume PDF in a new tab">
            <img src={resume.image} width="1548" height="2189" alt={`The first page of ${person.name}'s resume. The PDF has the same content as text.`} />
          </a>
        </div>
      </div>
    </dialog>
  );
}
