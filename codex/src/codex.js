// Executed in a dedicated world in the main Codex window. The renderer
// examines layout markers only. It never reads drafts, messages or account data.
const root=document.documentElement;
const styles=document.createElement('style');
styles.id='yanami-cx-skin-css';styles.textContent=sheetText;document.head.append(styles);
const model=createModel(CFG.catalog);
// Only this versioned key belongs to the studio. No permanent bridge to the chat page.
const userKey=CFG.demo?'yanami.codex.demo.v3':'yanami.codex.studio.v3';
let initial=CFG.prefs;
try{const local=localStorage.getItem(userKey);if(local)initial=JSON.parse(local)}catch{}
const store=createStore(model,initial,async text=>{
  try{localStorage.setItem(userKey,text);return true}catch{return false}
});
const gallery=new Map();
function asset(key){
  if(CFG.thumbs[key])return CFG.thumbs[key];
  const row=model.rows.find(t=>t.hero===key);
  return gallery.get(key)||CFG.thumbs[row?.thumb];
}
function receive(e){
 if(e.key===userKey&&e.newValue)store.receive(e.newValue);
}
function flush(){void store.flush()}
window.addEventListener('storage',receive);
window.addEventListener('pagehide',flush);
const opening=createOpening(store,asset);
const wall=document.createElement('div'), art=document.createElement('div');
wall.id='yanami-cx-art-stage';wall.setAttribute('aria-hidden','true');
art.className='yn-v4-art';wall.append(art);
const panel=document.createElement('dialog');
panel.id='yanami-cx-gallery-backdrop';panel.setAttribute('aria-label','八奈见主题管理器');
panel.innerHTML='<button type="button" id="yc-close" aria-label="关闭主题管理器"><svg width="18" height="18" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 5L15 15M5 15L15 5"/></svg></button><div class="yc-scroll"><div data-yn-studio></div></div>';
const inner=panel.querySelector('[data-yn-studio]');
let unmount,host,frame=0,closed=false,home=true;
function show(){
  if(closed||panel.open||!shell())return;
  document.body.appendChild(panel);
  panel.showModal();
  unmount=mountStudio(inner,store,asset,opening);
  panel.querySelector('.yc-scroll').scrollTop=0;
}
function hide(){
  if(panel.open)panel.close();
  unmount?.();unmount=null;panel.remove();
}
panel.querySelector('#yc-close').onclick=hide;
panel.oncancel=e=>{e.preventDefault();hide()};
panel.onclick=e=>{
  const r=panel.getBoundingClientRect();
  if(e.target===panel&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))hide();
  else if(e.target.closest('.ys-nav'))panel.querySelector('.yc-scroll').scrollTop=0;
};
function hotkey(e){
 if(shell()&&e.code==='KeyS'&&e.altKey&&e.shiftKey&&!e.repeat&&!e.isComposing){
  e.preventDefault();e.stopPropagation();panel.open?hide():show();
 }
}
function visible(selector,scope=document) {
  for(const n of scope.querySelectorAll(selector)){
    if(n.checkVisibility&&!n.checkVisibility({visibilityProperty:true,opacityProperty:true}))continue;
    const r=n.getBoundingClientRect();
    if(r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.top<innerHeight&&r.left<innerWidth)return n;
  }
}
function put(n,key,value){
  if(value==null){if(n.hasAttribute(key))n.removeAttribute(key)}
  else if(n.getAttribute(key)!==String(value))n.setAttribute(key,value);
}

const mainSelector='main[data-app-shell-main-surface],main#app-shell-main,[data-app-shell-main-pane]';
const composerSelector='form[data-composer-placement],[data-codex-composer-root],form[data-thread-find-composer]';
const threadSelector='.thread-scroll-container,[data-message-author-role],[data-local-conversation-user-anchor],[data-local-conversation-final-assistant],[data-turn-response]';
const homeSelector='[data-home-feed-viewport],[data-home-feed-composer],[data-home-below-composer],[data-testid="home-icon"],[data-composer-placement="home"]';
const busyLogin='input[type=password],input[autocomplete="one-time-code"],input[autocomplete="current-password"]';
const shell=()=>document.querySelector(mainSelector) && !document.querySelector(busyLogin);
const sign=document.createElement('div');
sign.id='yanami-cx-caption';
sign.innerHTML='<span class="yn-heading"><i class="yn-sign" aria-hidden="true"></i><span></span></span>';
const menuItem=document.createElement('button');
menuItem.id='yanami-cx-menu';menuItem.type='button';menuItem.setAttribute('role','menuitem');
menuItem.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 0 0 0 18h1.4a1.9 1.9 0 0 0 1.5-3.1 2 2 0 0 1 1.5-3.2H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3Z"/><g stroke="none" fill="currentColor"><circle cx="7" cy="12" r="1.4"/><circle cx="10" cy="8" r="1.4"/><circle cx="15" cy="8" r="1.4"/><circle cx="17.5" cy="11.5" r="1.4"/></g></svg>'+'<span>主题管理器</span><kbd>⌥⇧S</kbd>';
menuItem.onclick=event=>{event.preventDefault();event.stopPropagation();show()};
menuItem.addEventListener('keydown',event=>{
  if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return;
  const near=event.key==='ArrowDown'?menuItem.nextElementSibling:menuItem.previousElementSibling;
  if(near?.matches('[role=menuitem]')){event.preventDefault();event.stopPropagation();near.focus()}
});
function mountEntry(){
 // Match a pair of standard menu labels, only in a visible menu. Do not
 // attach a separate native window or overlay the account or Invite button.
 let anchor=null;
 for(const menu of document.querySelectorAll('[role="menu"],[data-radix-menu-content],[data-popper-placement]:not([role="tooltip"])')){
   if(!menu.getClientRects().length)continue;
   const items=[...menu.querySelectorAll('[role="menuitem"]')].filter(n=>n!==menuItem);
   const exact=(node,pat)=>pat.test((node.getAttribute('aria-label')||'').trim())||pat.test((node.textContent||'').trim());
   if(!items.some(n=>exact(n,/^(个人资料|個人資料|Profile|My profile|工作空间设置|Workspace settings|显示迷你界面|Show mini|设置|Settings)/i)))continue;
   anchor=items.find(n=>exact(n,/^(个性化|個人化|Personalization|Personalisation)$/i));if(anchor)break;
 }
 if(anchor){
   if(anchor.nextElementSibling!==menuItem){
     const css=getComputedStyle(anchor);
     menuItem.style.minHeight=anchor.offsetHeight+'px';
     menuItem.style.fontSize=css.fontSize;
     menuItem.style.fontWeight=css.fontWeight;
     menuItem.style.paddingInline=css.paddingInline;
     menuItem.style.columnGap=css.columnGap;
     anchor.after(menuItem);
   }
 }
 else menuItem.remove();
}
let marked=new Map();
function releasePane(){
 wall.remove();sign.remove();
 if(host)observerSize.unobserve(host);
 for(const [el,attrs] of marked)for(const name of attrs)put(el,name,null);
 marked.clear();host=null;
}
let wallpaperURL='';
function styleWall(){
 const s=store.view;
 if(!host||!s.row||s.focus){wall.remove();return}
 if(wall.parentElement!==host)host.prepend(wall);
 put(art,'data-home',home);
 Object.assign(art.style,model.wallpaper(s,home,{width:wall.clientWidth,height:wall.clientHeight}));
 const url=asset(s.row.hero);
 if(wallpaperURL!==url){art.style.backgroundImage='url('+JSON.stringify(url)+')';wallpaperURL=url}
}
function layout(){
 frame=0;if(closed)return;
 if(!shell()){releasePane();menuItem.remove();if(panel.open)hide();return}
 mountEntry();
 const s=store.view;
 if(!s.row){releasePane();return}
 const pane=visible('main[data-app-shell-main-surface],main#app-shell-main')||visible('[data-app-shell-main-pane]');
 if(!pane || visible('[data-settings-panel-slug]',pane)) {releasePane();return}
 const composer=visible(composerSelector,pane);
 const thread=visible(threadSelector,pane);
 const hero=visible(homeSelector,pane);
 if(!composer&&!thread&&!hero){releasePane();return}
 if(host!==pane){releasePane();host=pane;observerSize.observe(host)}
 home=!!(hero||composer?.closest('[data-home-feed-composer]')||composer?.getAttribute('data-composer-placement')==='home') &&
     !visible('[data-message-author-role],[data-local-conversation-user-anchor],[data-local-conversation-final-assistant]',pane);
 const next=new Map();
 const mark=(el,key,value='')=>{
   if(!el)return;
   const attr='data-yc-'+key;put(el,attr,value);
   if(!next.has(el))next.set(el,new Set());next.get(el).add(attr);
 };
 const narrow=pane.clientWidth<760||pane.clientHeight<510;
 mark(host,'host');mark(host,'scene',home?'home':'thread');
 if(getComputedStyle(host).position==='static'||host.hasAttribute('data-yc-position'))mark(host,'position');
 mark(host,'dock',s.focus?'native':narrow?'bottom':s.dock);
 const surface=composer?.closest('form[data-composer-placement],form[data-thread-find-composer]')||composer?.querySelector('form[data-composer-placement]')||composer;
 const editor=surface?.querySelector('[data-codex-composer-root]')||surface;
 mark(editor,'editor');
 const titlebar=visible('[data-app-shell-main-titlebar],[data-app-shell-titlebar]',host);
 const top=titlebar?Math.max(0,Math.min(80,titlebar.getBoundingClientRect().bottom-host.getBoundingClientRect().top)):0;
 wall.style.top=top+'px';
 for(const el of [composer,thread,hero]) {
    for(let p=el?.parentElement;p&&p!==host&&host.contains(p);p=p.parentElement){
      if(p!==editor && p!==surface && !p.matches('[data-message-author-role],pre,code,[role=dialog]'))mark(p,'plane');
    }
 }
 if(home&&!s.focus&&surface){
   let block=surface.closest('[data-home-feed-composer]')?.parentElement || surface;
   // The host sometimes wraps the input in a centered max-width container.
   // Expand only ancestors that are visibly narrower than the content pane.
   for(let node=block.parentElement;node&&node!==host&&host.contains(node);node=node.parentElement){
     const r=node.getBoundingClientRect();
     if(node.matches('[data-home-feed-viewport],[data-app-shell-page-surface]'))break;
     if(node.hasAttribute('data-yc-expand') || (r.width>230&&r.width<host.clientWidth*.86 && r.height<host.clientHeight*.84))mark(node,'expand');
   }
   mark(block,'hero');
   if(sign.parentElement!==block)block.prepend(sign);
   if(sign.lastElementChild.lastElementChild.textContent!==s.title)sign.lastElementChild.lastElementChild.textContent=s.title;
 }else sign.remove();
 for(const [el,attrs] of marked)for(const name of attrs)if(!next.get(el)?.has(name))put(el,name,null);
 marked=next;
 styleWall();
}
function schedule(){if(!frame&&!closed)frame=requestAnimationFrame(layout)}
const observerSize=new ResizeObserver(schedule);
const observer=new MutationObserver(list=>{
 for(const m of list){
  if(m.target.closest?.('.yn-opening,#yanami-cx-gallery-backdrop,#yanami-cx-art-stage,#yanami-cx-caption,#yanami-cx-menu'))continue;
  if(m.type==='attributes'||[...m.addedNodes,...m.removedNodes].some(n=>n.nodeType===1)){schedule();return}
 }
});
let last;
function sync(kind){
 const s=store.view;
 if(s.row!==last){
   if(last)for(const k of Object.keys(last.tokens))root.style.removeProperty(k);
   if(s.row)for(const [k,v] of Object.entries(s.row.tokens))root.style.setProperty(k,v);
   last=s.row;
   put(root,'data-yn-cx-active',last?true:null);
   put(root,'data-yn-cx-mode',last?.appearance);
   put(root,'data-yn-cx-theme',last?.id);put(root,'data-yn-preset',last?.preset);
   
 }
 if(s.row)root.style.setProperty('--yc-glass',(s.focus?100:s.look.glass)+'%');
 else root.style.removeProperty('--yc-glass');
 if(kind==='drag')styleWall();else layout();
}
const off=store.subscribe(sync);
function dispose(){
 if(closed)return;closed=true;clearEarly();
 observer.disconnect();observerSize.disconnect();cancelAnimationFrame(frame);
 document.removeEventListener('keydown',hotkey,true);
 window.removeEventListener('resize',schedule);
 opening.close();hide();off();store.close();releasePane();menuItem.remove();styles.remove();put(root,'data-yn-preset',null);
 if(last)for(const k of Object.keys(last.tokens))root.style.removeProperty(k);
 for(const k of ['active','mode','theme'])put(root,'data-yn-cx-'+k,null);
 root.style.removeProperty('--yc-glass');
 window.removeEventListener('storage',receive);
 window.removeEventListener('pagehide',flush);
 for(const url of gallery.values())URL.revokeObjectURL(url);
 gallery.clear();delete window.__YANAMI_CX_V3__;
}
window.__YANAMI_CX_V3__={
 rev:CFG.rev,dispose,show,hide,replay:()=>opening.play(),
 status:()=>({id:store.view.id,duration:store.prefs.openingMs,acting:store.prefs.acting,enabled:store.prefs.opening,total:gallery.size,visible:!!host?.isConnected,scene:host?.dataset.ycScene||null}),
 add(id,data){
   const row=model.byId[id];
   if(!Object.hasOwn(model.byId,id)||gallery.has(row.hero))return;
   const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0));
   const url=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));
   gallery.set(row.hero,url);
   if(id!==store.view.id)return;
   styleWall();
   const demo=inner.querySelector('.ys-wall');
   if(demo)demo.style.backgroundImage='url("'+url+'")';
 },
 begin(){
   clearEarly();if(CFG.intro&&!touched)opening.arm();
   CFG.intro=false;
 }
};
document.addEventListener('keydown',hotkey,true);
window.addEventListener('resize',schedule,{passive:true});
observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-hidden','inert','data-composer-placement','data-app-shell-sidebar-open','hidden']});
sync();
let touched=false;
function skipEarly(){touched=true}
for(const e of ['keydown','pointerdown','wheel'])window.addEventListener(e,skipEarly,{capture:true,passive:true,once:true});
function clearEarly(){for(const e of ['keydown','pointerdown','wheel'])window.removeEventListener(e,skipEarly,true)}
setTimeout(clearEarly,6000);
