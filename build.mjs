import { readFileSync, writeFileSync } from 'node:fs';
const read = file => readFileSync(new URL('src/' + file, import.meta.url), 'utf8');
const parts = {
  logo: readFileSync(new URL('src/papaya.png', import.meta.url)).toString('base64'),
  font: readFileSync(new URL('src/aptos-narrow.ttf', import.meta.url)).toString('base64'),
  css: read('style.css')
};
for(const [file,source] of [['index.html','initial.js'],['due-diligence.html','due-diligence.js']]){
  parts.script = ["'use strict';", 'const declarations = ' + read('declarations.json') + ';',
    read('questions.js'),read('flows.js'),read(source),read('table.js'),source==='due-diligence.js'?read('signature.js'):'',
    read('app.js'),read('draft.js')].join('\n');
  writeFileSync(new URL(file,import.meta.url),
    read('template.html').replace(/@@(logo|font|css|script)@@/g, (_, key) => parts[key]));
}
