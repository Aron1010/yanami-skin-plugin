// Local two-surface fixture. No Qianwen account, connection or conversation is needed.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const catalog=JSON.parse(read('themes.json')),thumbs={};
const jpg=key=>'data:image/jpeg;base64,'+fs.readFileSync(path.join(root,'extension/assets',key)).toString('base64');
for(const row of Object.values(catalog.variants))thumbs[row.thumb]=jpg(row.thumb);
const dest=process.env.CODEX_MEDIA_OUTPUT&&path.join(process.env.CODEX_MEDIA_OUTPUT,'4.0');
if(dest)fs.mkdirSync(dest,{recursive:true});
const html=`<style>*{box-sizing:border-box}body{margin:0;display:flex;font:14px system-ui}aside{width:238px;height:100vh;padding:16px}aside>div{display:flex;flex-direction:column;height:100%}.filler{flex:1}main{width:calc(100vw - 238px);height:100vh;position:relative}.guideComp-x,.composerRegion-x{height:calc(100vh - 48px);display:flex;flex-direction:column;align-items:center}.guideContainer-x{width:100%}.topWrapper-x,.composerGreeting-x{height:76px}.inputMotionCarrier-x,.composerStack-x{margin:auto;width:calc(100% - 80px)}.bg-capsule{height:148px;padding:18px}.composerStack-x{height:240px;margin-block:0}header{height:48px;padding:14px}section{position:relative}</style>
<aside id="new-nav-tab-wrapper"><div class="flex-col overflow-hidden"><h2>千问</h2><div class="surfaceSwitch-x"><button aria-selected="true">快速</button><button>千问Go!</button></div><p>＋　新对话</p><div class="filler"></div><div class="desktop-no-drag">设置</div></div></aside>
<main id="qianwen-left-panel"><header>Qwen-快速</header><div class="guideComp-x"><div class="guideContainer-x"><div class="topWrapper-x"><span>你好，我是千问</span></div><div class="inputMotionCarrier-x"><div class="inputOutWrap-x"><div class="bg-capsule"><div contenteditable="true">向千问提问</div></div></div></div></div></div></main>
<main class="workspace-x" hidden><header>千问 Go!</header><div class="composerRegion-x"><div class="composerGreeting-x">千问，你的工作助理</div><div class="composerStack-x"><div class="composerInner-x"><div class="bg-capsule"><div contenteditable="true">输入任务</div></div></div></div></div></main>`;
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']});
 try{
 const p=await browser.newPage({offline:true,viewport:{width:1130,height:760}});p.setDefaultTimeout(3500);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('https://fixture.invalid/**',route=>route.fulfill({contentType:'text/html',body:html}));
 await p.goto('https://fixture.invalid/');
 await p.evaluate(src=>{window.loadStudio=(0,eval)(src)},read('studio.js'));
 const load=async(prefs,intro)=>p.evaluate(c=>{loadStudio(c);window.__YANAMI_QW_V3__.add('42',c.img.split(',')[1]);window.__YANAMI_QW_V3__.begin()}, {catalog,thumbs,prefs,intro,rev:401,img:jpg(catalog.variants['42'].hero)});
 const shot=async name=>{if(dest)await p.screenshot({type:'jpeg',quality:94,path:path.join(dest,name+'.jpg')})};
 const $=k=>p.locator('[data-action="'+k+'"]'),btn=p.locator('#yanami-qw-sidebar-btn'),op=p.locator('.yn-opening');
 await load({manual:'42'},true);
 await op.waitFor({state:'visible'});
 assert.equal(await op.evaluate(n=>n.getAnimations()[0].effect.getTiming().duration),4000);
 assert.equal(await p.locator('.ya-blink').count(),2);
 await op.evaluate(n=>{for(const a of n.getAnimations({subtree:true})){a.pause();a.currentTime=2450}});
 await p.waitForTimeout(80);await shot('opening');
 await p.keyboard.press('Escape');await op.waitFor({state:'detached'});
 await shot('quick');await btn.click();await shot('gallery');
 for(const item of Object.values(catalog.variants)){
   await $('choose:'+item.id).click();
   assert.equal(await p.evaluate(()=>document.documentElement.dataset.ynQwTheme),item.id);
 }
 await $('choose:42').click();await $('fav:35').click();await $('filter:favorites').click();
 assert.equal(await p.locator('[data-identity]').count(),1);
 await $('tab:adjust').click();
 await p.locator('[data-range=zoom]').fill('137');await p.locator('[data-field=dock]').selectOption('left');
 await shot('adjust');
 assert.equal(await p.locator('[data-yq-host]').getAttribute('data-yq-dock'),'left');
 await $('toggle:focus').click();assert.equal(await p.locator('#yanami-qw-art-stage').count(),0);
 await $('toggle:focus').click();await $('reset').click();
 await $('tab:auto').click();await $('mode:clock').click();await $('add').click();await $('mode:manual').click();
 await $('tab:gallery').click();await $('filter:all').click();await $('choose:42').click();
 await $('tab:opening').click();await shot('settings');
 await $('replay').click();await op.waitFor({state:'visible'});await p.mouse.click(516,372);
 await op.waitFor({state:'detached',timeout:600});
 await $('toggle:acting').click();await $('replay').click();await op.waitFor({state:'visible'});assert.equal(await p.locator('.ya-rig').count(),0);await p.keyboard.press('Escape');
 await $('toggle:acting').click();await p.keyboard.press('Escape');
 await p.evaluate(()=>{const m=document.querySelectorAll('main'),b=document.querySelectorAll('aside .surfaceSwitch-x button');m[0].hidden=true;m[1].hidden=false;b[1].setAttribute('aria-selected','true');b[0].removeAttribute('aria-selected')});
 await p.waitForSelector('[data-yq-host=work]');await shot('go');
 await p.setViewportSize({width:920,height:685});await p.waitForSelector('[data-yq-dock=bottom]');await shot('compact');
 await p.evaluate(()=>{let n=document.createElement('div');n.dataset.messageId='demo';document.querySelector('.workspace-x').append(n)});
 await p.waitForSelector('[data-yq-scene=thread]');assert.equal(await p.locator('.yn-v4-art').evaluate(n=>n.style.opacity),'0.09');
 await p.keyboard.press('Alt+Shift+S');await $('native').click();assert.equal(await p.locator('[data-yq-host],#yanami-qw-art-stage').count(),0);
 await $('choose:42').click();
 const saved=await p.evaluate(()=>{window.__YANAMI_QW_V3__.dispose();return JSON.parse(localStorage.getItem('yanami.qianwen.studio.v3'))});
 assert.deepEqual(saved.favorites,['35']);assert.equal(saved.openingMs,4000);
 assert.equal(await p.locator('#yanami-qw-sidebar-slot,#yanami-qw-gallery-backdrop,[data-yq-host],#yanami-qw-skin-css,.yn-opening').count(),0);
 await load({manual:'06'},false);assert.equal(await btn.count(),1);assert.equal(await p.evaluate(()=>document.documentElement.dataset.ynQwTheme),'42');
 await p.evaluate(()=>window.__YANAMI_QW_V3__.dispose());
 await p.goto('about:blank');await p.goto('https://fixture.invalid/');
 await p.evaluate(src=>{window.loadStudio=(0,eval)(src)},read('studio.js'));
 await load({manual:'06'},true);
 await op.waitFor({state:'visible'});
 assert.equal(await op.getAttribute('data-theme'),'42');
 assert.equal(await op.locator('img').evaluate(img=>img.naturalWidth),3840);
 const elapsed=await op.evaluate(n=>new Promise(resolve=>{
   n.addEventListener('animationend',e=>{if(e.target===n&&e.animationName==='yo-finish')resolve(e.elapsedTime)});
   setTimeout(()=>resolve(-1),4900);
 }));
 assert.equal(elapsed,4);console.log('PASS persisted theme, actual auto opening end event',elapsed);
 assert.deepEqual(errors,[]);
 console.log('PASS 10 themes, 4s, click/Esc, modal replay, favorites, work/daily/thread, focus, zoom, dock, schedule, restore and detach');
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,460));process.exitCode=1});
