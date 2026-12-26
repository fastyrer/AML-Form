import { readFileSync, writeFileSync } from 'node:fs';
const read = file => readFileSync(new URL('src/' + file, import.meta.url), 'utf8');
const parts = {
  logo: readFileSync(new URL('src/papaya.png', import.meta.url)).toString('base64'),
  css: read('style.css'),
  script: ["'use strict';", 'const declarations = ' + read('declarations.json') + ';',
    read('questions.js'), read('flows.js'), read('app.js'), read('draft.js')].join('\n')
};
writeFileSync(new URL('index.html', import.meta.url),
  read('template.html').replace(/@@(logo|css|script)@@/g, (_, key) => parts[key]));
