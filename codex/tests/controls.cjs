const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
// Optional integration check. Load only CSS from the installed WebView archive.
const {chromium}=require('playwright');
const target=process.env.CODEX_MEDIA_OUTPUT;
if(!target)throw Error('Set CODEX_MEDIA_OUTPUT for QA captures');

function loadStyles(archive){
 const orig='/Applications/ChatGPT.app/Contents/Resources/'+archive+'.asar',fd=fs.openSync(orig,'r');
 const read=(n,at)=>{const b=Buffer.alloc(n);fs.readSync(fd,b,0,n,at);return b};
 const b=read(16,0),len=b.readUInt32LE(12),base=8+b.readUInt32LE(4);
 const head=JSON.parse(read(len,16));
 const table={};
 function add(m,p){for(const [k,v] of Object.entries(m.files)){if(v.files)add(v,p+k+'/');else if(v.offset)table[p+k]=v}}
 add(head,'');
 return {list:Object.keys(table).filter(k=>k.endsWith('.css')),close:()=>fs.closeSync(fd),size:k=>table[k].size,get:k=>read(table[k].size,base+Number(table[k].offset)).toString()};
}
const archive=loadStyles('webview');
const themes=require('../themes.json').variants;
const files=archive.list.filter(k=>k.endsWith('.css')).sort((x,y)=>archive.size(y)-archive.size(x));
const styles=[files[0],files[1],files.find(k=>archive.get(k).includes('.ComposerSurface-kBJVbE{')&&archive.get(k).includes('--composer-layout-surface-fill:')),files.find(k=>archive.get(k).includes('data-markdown-text-tone=user-message'))];
const css=styles.map(k=>archive.get(k)).join('\n');
archive.close();
assert(css.includes('var(--composer-layout-surface-fill)')&&css.includes('.bg-user-message{'));
console.log('App CSS loaded for local test:',styles.map(k=>path.basename(k)),css.length);
(async()=>{
 const executablePath=process.env.CHROME_BIN;
 const b=await chromium.launch({executablePath,headless:true,args:['--disable-background-networking']});
 try{
 const p=await b.newPage({viewport:{width:1911,height:946},deviceScaleFactor:1});
 const errors=[];p.on('pageerror',err=>errors.push(String(err)));
 await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
 p.setDefaultTimeout(3500);
 const file=require('url').pathToFileURL(path.resolve(__dirname,'../preview.html')).href;
 await p.goto(file+'#thread');await p.waitForSelector('[data-yc-host]');
 await p.evaluate(css=>{
   let s=document.createElement('style');s.textContent=css;document.head.prepend(s);
   const h=document.documentElement;
   h.dataset.codexOs='darwin';h.dataset.codexWindowType='electron';
   h.style.cssText+=';--color-surface-card:#f6f3ef;--app-color-background-card:#f6f3ef;--color-surface-elevated-secondary:#edeae7;--color-text-user-message:#242524;--color-text-secondary-ghost:#242524;--link-primary-text-color:#285e42;--app-color-icon-secondary:#242524;';
   const q=s=>document.querySelector(s);
   q('.user').innerHTML='<span class="whitespace-pre-wrap text-user-message MarkdownRoot-rZKhxa" data-markdown-text-tone="user-message">继续</span>';
   q('.answer a').innerHTML='<span class="text-token-text-link-foreground">相册排版.css</span>';
   q('#account').innerHTML='<span class="initial">M</span><span class="text-default">MyTeam</span>';
   q('#summary .summary-line').classList.add('text-default');
   const footer=q('[data-composer-footer-responsive]');
   footer.insertAdjacentHTML('afterbegin','<button data-color="danger" class="text-danger" type="button" style="color: rgb(229, 80, 60)">!</button>');
   q('[data-yc-editor] textarea').insertAdjacentHTML('beforebegin','<div class="ProseMirror" contenteditable="true" style="position:absolute;visibility:hidden">测试</div>');
   q('.answer').insertAdjacentHTML('beforeend','<div class="monaco-editor"><span id="diff" style="color:rgb(29,159,99)">+1</span></div>');
 },css);
 const click=id=>p.locator('[data-action="'+id+'"]').click();
 const order=['06','42','35','11','19','12','05','45','40','39'];
 const report=[];
 for(const native of ['light','dark']){
  await p.evaluate(mode=>{
    document.documentElement.style.colorScheme=mode;
    document.documentElement.classList.toggle('dark',mode==='dark');
    document.documentElement.classList.toggle('light',mode==='light');
  },native);
  for(const id of order){
   await p.click('#show');await click('choose:'+id);await p.click('#yc-close');
   await p.evaluate(async()=>{
     const i=new Image;i.src=document.querySelector('.yn-v4-art').style.backgroundImage.split('"')[1];await i.decode();
   });
   const stats=await p.evaluate(()=>{
    const q=s=>document.querySelector(s);
    const color=(s,prop='color',pseudo)=>getComputedStyle(q(s),pseudo)[prop];
    const px=document.createElement('canvas');px.width=px.height=1;
    const ctx=px.getContext('2d',{willReadFrequently:true});
    const rgb=s=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=s;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data]};
    function luminance(a){const z=a.slice(0,3).map(x=>x/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*z[0]+.7152*z[1]+.0722*z[2]}
    const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return +((Math.max(x,y)+.05)/(Math.min(x,y)+.05)).toFixed(2)};
    const checks={};
    for(const [name,s,bg,pseudo] of [
       ['card','[data-summary-panel-variant]','[data-summary-panel-variant]'],
       ['source','#summary .text-secondary.summary-line','[data-summary-panel-variant]'],
       ['cardButton','#dismiss','[data-summary-panel-variant]'],
       ['composer','[contenteditable]','[data-yc-editor]'],['placeholder','textarea','[data-yc-editor]','::placeholder'],
       ['model','.tools .text-secondary','[data-yc-editor]'],['bubble','.user span','.user'],
       ['account','#account .text-default','aside'],['toolbar','#sources','header'],
       ['link','.answer a span','.answer a'],['send','.tools [type=submit]','.tools [type=submit]']
    ]){
      const fg=rgb(color(s,'color',pseudo)),base=rgb(color(bg,'backgroundColor'));
      // For a translucent layer check the worst case over both a white and a black pixel.
      let low=ratio(fg,base);
      if(base[3]<255)for(const extreme of [0,255]){
        const merged=base.slice(0,3).map(c=>c*base[3]/255+extreme*(1-base[3]/255));
        low=Math.min(low,ratio(fg,merged));
      }
      checks[name]=[low,fg.slice(0,3),base.slice(0,3)];
    }
    return {checks,inner:rgb(color('[data-composer-surface-variant]','backgroundColor'))[3],diff:color('#diff'),danger:color('[data-color=danger]'),id:document.documentElement.dataset.ynCxTheme};
   });
   assert.equal(stats.id,id);
   assert.equal(stats.inner,0,'inner opaque layer '+id);
   assert.equal(stats.diff,'rgb(29, 159, 99)');assert.equal(stats.danger,'rgb(229, 80, 60)');
   const comp=stats.checks;
   const rgb=key=>themes[id].tokens['--yn-'+key].slice(1).match(/../g).map(x=>parseInt(x,16));
   assert.deepEqual(comp.card[2],rgb('input'));assert(comp.composer[2].every((v,i)=>Math.abs(v-rgb('input')[i])<=1),id+' editor base colour');
   assert.deepEqual(comp.bubble[1],rgb('ink'));assert.deepEqual(comp.account[1],rgb('ink'));
   const minimum=Math.min(...Object.values(comp).map(v=>v[0]));
   for(const [component,parts] of Object.entries(comp))if(parts[0]<4.5)errors.push([native,id,component,parts]);
   report.push({native,id,minimum,checks:comp});
   console.log(native,id,'min',minimum);
   if((id==='06'||id==='42')&&native==='light'){
    await p.screenshot({path:path.join(process.env.CODEX_MEDIA_OUTPUT,'302-css-'+id+'.jpg'),type:'jpeg',quality:93});
   }
  }
 }
 await p.click('#show');await click('native');await p.click('#yc-close');
 assert(!await p.locator('html[data-yn-cx-active]').count());
 assert.equal(await p.locator('html').evaluate(n=>getComputedStyle(n).getPropertyValue('--color-surface-card').trim()),'#f6f3ef');
 fs.writeFileSync(path.join(process.env.CODEX_MEDIA_OUTPUT,'302-metrics.json'),JSON.stringify(report,null,2));
 assert.deepEqual(errors,[]);
 console.log('PASS 20 switches across two native modes, 220 colour pairs and native restore');
 }finally{await b.close()}
})().catch(e=>{console.error(String(e).slice(0,1050));process.exitCode=1});
