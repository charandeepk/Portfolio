// Builds the Angular editor and puts it where the site serves it from.
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync } from 'node:fs';
execSync('npm run build', { cwd: '../studio', stdio: 'inherit' });
mkdirSync('public/studio', { recursive: true });
cpSync('../studio/dist/main.js', 'public/studio/editor.js');
cpSync('../studio/dist/3rdpartylicenses.txt', 'public/studio/licenses.txt');
