import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const out = root;
const assets = path.join(out,'assets');
const digest = data => createHash('sha256').update(data).digest('hex');
const read = name => fs.readFile(path.join(root,name),'utf8');
const write = (name,data) => fs.writeFile(path.join(out,name),data);
const json = value => JSON.stringify(value,null,2)+'\n';
const input = JSON.parse(await read('design-tokens.json'));
const faces = {
  sans:'-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif',
  grotesk:'"Helvetica Neue","PingFang SC",sans-serif',
  mincho:'"Songti SC","Hiragino Mincho ProN",serif',
  book:'"Iowan Old Style","Songti SC",Georgia,serif',
  rounded:'ui-rounded,"Hiragino Maru Gothic ProN","PingFang SC",sans-serif',
  notebook:'"Kaiti SC","STKaiti","Songti SC",serif'
};
function variables(row) {
  const {colors,styleProfile:p,layout,appearance}=row;
  const alignRight=layout.dock.endsWith('right');
  const scale=layout.heroWidthScale ?? 1;
  const heroWidth='clamp('+Math.round(380*scale)+'px,'+Number((51*scale).toFixed(2))+'%,'+Math.round(740*scale)+'px)';
  const values={...colors, scheme:appearance, position:layout.position, align:alignRight?'flex-end':'flex-start',
    'home-width':heroWidth, 'home-narrow-width':Math.round(100*scale)+'%',
    margin:alignRight?'0 3.5%':'3.5% 0',display:faces[p.fontRole],ui:faces.sans,
    radius:p.radius, 'small-radius':p.bubbleRadius, 'bubble-radius':p.bubbleRadius,'button-radius':p.buttonRadius,
    border:[p.borderWidth,p.borderStyle,p.borderColorOverride].join(' '),shadow:p.frameShadow,hover:p.hoverShadow,
    focus:p.focusShadow,trim:p.composerTrim,rail:p.sidebarRail,'side-pattern':p.sidebarTexture,'think-rule':p.thinkRule,
    'code-rule':p.codeRule,placeholder:JSON.stringify(row.copywriting.composerPlaceholder)};
  const vars=Object.fromEntries(Object.entries(values).map(([k,v])=>['--yn-'+k,v]));
  return vars;
}
function jpegSize(bytes) {
  if(bytes.readUInt16BE(0)!==0xffd8 || bytes.readUInt16BE(bytes.length-2)!==0xffd9) throw Error('Incomplete JPEG');
  for(let pos=2;pos+8<bytes.length;) {
    if(bytes[pos++]!==255) break;
    while(bytes[pos]===255)pos++;
    const marker=bytes[pos++];
    const len=bytes.readUInt16BE(pos);
    if([0xc0,0xc1,0xc2].includes(marker)) return [bytes.readUInt16BE(pos+5),bytes.readUInt16BE(pos+3)];
    if(len<2)break;
    pos+=len;
  }
  throw Error('Invalid JPEG');
}
// The ten approved masters and their curated thumbnails ship with the source.
const catalog={defaultTheme:input.meta.defaultTheme,original:input.original,variants:{}};
const imagesForDemo={};
for (const row of Object.values(input.variants)) {
  const bytes=await fs.readFile(path.join(assets,row.heroAsset));
  if(digest(bytes)!==row.sha256||jpegSize(bytes).join('x')!=='3840x2160') throw Error('4K master mismatch '+row.id);
  const thumb='thumbs/'+row.slug+'.jpg';
  const preview=await fs.readFile(path.join(assets,thumb));
  if(jpegSize(preview).join('x')!=='720x405')throw Error('Invalid preview '+thumb);
  const data='data:image/jpeg;base64,'+preview.toString('base64');
  imagesForDemo[thumb]=data;
  // Horizontal focus for a square crop of each 720 x 405 illustration.
  const crop={ '05':6,'06':100,'11':89,'12':15,'19':25,'35':11,'39':8,'40':52,'42':7,'45':65 };
  catalog.variants[row.id]={
    crop:crop[row.id],threadOpacity:row.layout.threadOpacity,threadAnchor:row.layout.threadAnchor,
    id:row.id,displayName:row.displayName,shortName:row.shortName,appearance:row.appearance,
    preset:row.styleProfile.preset,dock:row.layout.dock,hero:row.heroAsset,thumb,cardMeta:row.cardMeta,
    copywriting:row.copywriting,tokens:variables(row)
  };
}
const ids=Object.keys(catalog.variants).sort();
if(ids.join(',')!=='05,06,11,12,19,35,39,40,42,45')throw Error('Unexpected selection');
const ranked=Object.values(catalog.variants).sort((a,b)=>a.cardMeta.order-b.cardMeta.order);
const galleryRows=[...ranked,catalog.original];
if(galleryRows.some((row,i)=>row.cardMeta.order!==i+1) ||
   catalog.original.number!==String(catalog.original.cardMeta.order) ||
   ranked.some(row=>!row.dock.endsWith(row.cardMeta.miniDock))) {
  throw Error('Invalid gallery order or docking position');
}
const source=async names=>(await Promise.all(names.map(n=>read('src/'+n)))).join('\n');
const core=await source(['state.js','acting.js','opening.js','studio.js']);
const css=await source(['studio.css','opening.css','acting.css']);
const skin='(function(CFG){\n"use strict";\n'+core+'\nconst sheetText='+JSON.stringify(css+'\n'+await read('src/codex.css'))+';\n'+await read('src/codex.js')+'\n})';
await write('studio.js',skin);
await write('model.mjs',(await read('src/state.js')).split('function createStore')[0]+'export { createModel };\n');
const demo=structuredClone(catalog);

const template=await read('src/preview.html');
const page=template.replace('__SKIN__',()=>skin).replace('__DEMO__',()=>JSON.stringify({catalog:demo,thumbs:imagesForDemo,rev:302,intro:false,demo:true}).replaceAll('<','\\u003c'));
await write('preview.html',page);
await write('themes.json',json(catalog));
const hashes={};
for(const name of ['native/YanamiCodexObserver','session.mjs','model.mjs','themes.json','studio.js',...ranked.flatMap(row=>['assets/'+row.hero,'assets/'+row.thumb])].sort())
 hashes[name]=digest(await fs.readFile(path.join(root,name)));
await write('desktop.sha256.json',json(hashes));
console.log('Yanami Studio · Codex',input.meta.version,'·',ranked.length,'4K themes', Object.keys(hashes).length,'files');
