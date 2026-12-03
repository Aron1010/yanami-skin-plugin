import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const root = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(root,'plugin');
const assets = path.join(out,'assets');
const digest = data => createHash('sha256').update(data).digest('hex');
const read = name => fs.readFile(path.join(root,name),'utf8');
const write = (name,data) => fs.writeFile(path.join(out,name),data);
const json = value => JSON.stringify(value,null,2)+'\n';
const input = JSON.parse(await read('design-tokens.json'));
const external = process.argv[2];
const run = promisify(execFile);
const faces = {
  sans:'-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif',
  grotesk:'"Helvetica Neue","PingFang SC",sans-serif',
  mincho:'"Songti SC","Hiragino Mincho ProN",serif',
  book:'"Iowan Old Style","Songti SC",Georgia,serif',
  rounded:'ui-rounded,"Hiragino Maru Gothic ProN","PingFang SC",sans-serif',
  notebook:'"Kaiti SC","STKaiti","Songti SC",serif'
};
const native = {
  canvas:['alias-bg-base','alias-bg-layer-1'],
  sidebar:['specific-sidebar-fill','specific-sidebar-tint','specific-sidebar-glass-fill','specific-sidebar-glass-collapsed-fill','alias-bg-module-platform','alias-bg-layer-2'],
  input:['specific-input-major','specific-menu','alias-card-fill','alias-bg-layer-3','alias-button-floating-fill'],
  bubble:['specific-bubble','specific-sidebar-nav-item-active','specific-sidebar-glass-hover','alias-interactive-bg-hover','alias-markdown-inline-code'],
  ink:['alias-label-primary','alias-label-primary-bluish','alias-brand-text'],
  muted:['alias-label-secondary','alias-label-tertiary'],
  accent:['alias-brand-primary','alias-link','alias-button-primary-fill','alias-state-business-primary','alias-border-selected','alias-trajectory-accent'],
  second:['specific-sidebar-nav-item-active-accent'],
  onAccent:['alias-label-primary-foreground'],
  line:['alias-border-l2','alias-border-l3','alias-border-l4'],
  code:['alias-markdown-code-block','alias-markdown-code-block-banner']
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
  for(const [k,names] of Object.entries(native)) for(const name of names)vars['--dsw-'+name]=colors[k];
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
// macOS ImageIO renders the thumbnails through sips. Always start from the
// approved master, including on a rebuild, so JPEG losses never accumulate.
async function thumbnail(source, dest) {
  for (const quality of [88, 78, 68, 58, 50, 44, 40, 36, 31, 26]) {
    await run('/usr/bin/sips', ['-s','format','jpeg','-s','formatOptions',String(quality),
      '--resampleWidth','720',source,'--out',dest]);
    const bytes=await fs.readFile(dest);
    if(jpegSize(bytes).join('x')!=='720x405') throw Error('Incorrect thumbnail size: '+source);
    if(bytes.length<=69_500) return bytes;
  }
  throw Error('Thumbnail exceeds its byte budget: '+path.basename(source));
}
const thumbDir=path.join(assets,'thumbs');
await fs.mkdir(thumbDir,{recursive:true});
const catalog={defaultTheme:input.meta.defaultTheme,original:input.original,variants:{}};
const thumbnails=new Map();
const scratch=await fs.mkdtemp(path.join(tmpdir(),'yanami-thumbs-'));
try {
  for (const row of Object.values(input.variants)) {
    const artifact='assets/'+row.heroAsset;
    const source=external?path.join(external,row.heroAsset):path.join(out,artifact);
    const bytes=await fs.readFile(source);
    if(digest(bytes)!==row.sha256||jpegSize(bytes).join('x')!=='3840x2160') throw Error('4K master mismatch '+row.id);
    if(external) await write(artifact,bytes);
    const thumb='thumbs/'+row.slug+'.jpg';
    thumbnails.set(thumb,await thumbnail(source,path.join(scratch,row.slug+'.jpg')));
    catalog.variants[row.id]={
      id:row.id,displayName:row.displayName,shortName:row.shortName,appearance:row.appearance,
      preset:row.styleProfile.preset,dock:row.layout.dock,hero:row.heroAsset,thumb,cardMeta:row.cardMeta,
      copywriting:row.copywriting,tokens:variables(row)
    };
  }
} finally {
  await fs.rm(scratch,{recursive:true,force:true});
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
for(const [name,bytes] of thumbnails) await write('assets/'+name,bytes);
const css=await read('templates/desktop.css');
const client=(await read('templates/client.js')).replace('__YANAMI_DATA__',()=>JSON.stringify({catalog,css}));
const host=(await read('templates/index.js')).replace('__YANAMI_IDS__',()=>JSON.stringify([...ids,catalog.original.id])).replace('__DEFAULT_ID__',input.meta.defaultTheme);
const pkg={name:'dsh-yanami-blue',version:input.meta.version,description:input.meta.name,type:'module',main:'./index.js',
    exports:{'.':'./index.js','./client':'./client.js','./package.json':'./package.json','./assets/*':'./assets/*','./cordis.patch.yml':'./cordis.patch.yml'},
    dsh:{bundle:{patch:'./cordis.patch.yml'},client:{platform:'web',inject:['@deepseek-ai/dsh-client-ui-theme','@deepseek-ai/dsh-client-ui-conversation','@deepseek-ai/dsh-client-ui-settings-general']}}};
await Promise.all([write('client.js',client),write('index.js',host),write('package.json',json(pkg)),write('themes.json',json(catalog)),
  write('cordis.patch.yml','- insert:\n    - id: yanami-blue-skin\n      name: dsh-yanami-blue\n')]);
const hashes={};
const images=ranked.flatMap(row=>['assets/'+row.hero,'assets/'+row.thumb]);
for(const filename of Object.values(catalog.original.thumbs)) {
  const bytes=await fs.readFile(path.join(assets,filename));
  if(jpegSize(bytes).join('x')!=='720x405') throw Error('Invalid original appearance preview: '+filename);
  images.push('assets/'+filename);
}
for(const name of ['client.js','index.js','package.json','themes.json','cordis.patch.yml',...images].sort()) {
  hashes[name]=digest(await fs.readFile(path.join(out,name)));
}
await fs.writeFile(path.join(root,'plugin.sha256.json'),json(hashes));
const byteTotal=[...thumbnails.values()].reduce((n,bytes)=>n+bytes.length,0);
console.log('DeepSeek Harness '+input.meta.version+' · 10 张 4K 原图已核验 · 10 张画廊缩略图合计 '+byteTotal+' B');
