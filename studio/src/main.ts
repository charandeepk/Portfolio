import { createCustomElement } from '@angular/elements';
import { createApplication } from '@angular/platform-browser';
import { ProjectEditor } from './app/project-editor';

// The editor is an ordinary HTML element, <project-editor>. The React site loads this
// file only when the owner opens the editor, so visitors never download Angular.
createApplication()
  .then(({ injector }) =>
    customElements.define('project-editor', createCustomElement(ProjectEditor, { injector })))
  .catch((error) => console.error(error));
