'use strict';
const fs=require('node:fs'),path=require('node:path');
const file=p=>path.join(__dirname,p);
const text=p=>fs.readFileSync(file(p),'utf8');
const world=JSON.parse(text('data/world.json'));
const modules=['routes','trade','contracts','campaign','storage','chart','ui'];
const code='const world='+JSON.stringify(world)+';\n'+modules.map(name=>text('src/'+name+'.js')).join('\n');
const pieces={'/* CODE */':code,'/* STYLE */':text('src/layout.css'),'<!-- ICONS -->':text('art/supplies.svg'),'<!-- CHART -->':text('art/islands.svg')};
let html=text('src/page.html');
for(const [slot,payload] of Object.entries(pieces)){
 if(html.split(slot).length!==2)throw new Error('Missing or doubled slot '+slot);
 html=html.replace(slot,()=>payload);
}
if(/<script[^>]* src=|<img[^>]* src=|@import|url\(https?:/i.test(html))throw new Error('Offline build attempted to link to external resources');
fs.mkdirSync(file('build'),{recursive:true});
fs.writeFileSync(file('build/index.html'),html);
console.log('SW6: built build/index.html ('+Buffer.byteLength(html)+' bytes), 4 ports, no runtime network dependencies');
