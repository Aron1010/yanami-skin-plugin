// Top-level Qianwen chat and work panes share one studio. Never touch drafts
// or replace Qianwen's own composer. Observe only layout and surface markers.
const root=document.documentElement, sidebar='aside#new-nav-tab-wrapper';
const styles=document.createElement('style');
styles.id='yanami-qw-skin-css';styles.textContent=sheetText;document.head.append(styles);
const model=createModel(CFG.catalog);
// Only this versioned key belongs to the studio. No permanent bridge to the chat page.
const userKey='yanami.qianwen.studio.v3';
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
wall.id='yanami-qw-art-stage';wall.setAttribute('aria-hidden','true');
art.className='yn-v4-art';wall.append(art);
const slot=document.createElement('div');
slot.id='yanami-qw-sidebar-slot';slot.className='desktop-no-drag';
slot.innerHTML='<button type="button" id="yanami-qw-sidebar-btn" aria-label="主题皮肤" aria-haspopup="dialog" title="主题皮肤  ⌥⇧S"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="9" cy="9" r="1.8"/><path d="m4 17 5-4 3 3 5-6 4 5"/></svg><span>主题皮肤</span><small></small></button>';
const button=slot.firstElementChild;
const panel=document.createElement('dialog');
panel.id='yanami-qw-gallery-backdrop';panel.setAttribute('aria-label','八奈见主题皮肤');
panel.innerHTML='<button type="button" id="yq-close" aria-label="关闭主题皮肤"><svg width="18" height="18" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 5L15 15M5 15L15 5"/></svg></button><div class="yq-scroll"><div data-yn-studio></div></div>';
const inner=panel.querySelector('[data-yn-studio]');
let unmount,host,greeting,frame=0,closed=false,home=true,work=false;
function show(){
  if(closed||panel.open)return;
  document.body.appendChild(panel);
  panel.showModal();
  unmount=mountStudio(inner,store,asset,opening);
  panel.querySelector('.yq-scroll').scrollTop=0;
}
function hide(){
  if(panel.open)panel.close();
  unmount?.();unmount=null;panel.remove();
}
button.onclick=show;
panel.querySelector('#yq-close').onclick=hide;
panel.oncancel=e=>{e.preventDefault();hide()};
panel.onclick=e=>{
  const r=panel.getBoundingClientRect();
  if(e.target===panel&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))hide();
  else if(e.target.closest('.ys-nav'))panel.querySelector('.yq-scroll').scrollTop=0;
};
function hotkey(e){
 if(e.code==='KeyS'&&e.altKey&&e.shiftKey&&!e.repeat&&!e.isComposing){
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
const selection=()=>store.view.row;
const hostFlag='data-yq-host';
function releasePane(){
  wall.remove();
  if(greeting){put(greeting,'data-yq-title',null);greeting=null}
  if(host){
    observerSize.unobserve(host);
    for(const k of [hostFlag,'data-yq-layout','data-yq-dock','data-yq-scene'])put(host,k,null);
    host=null;
  }
}
function styleWall(){
 const s=store.view;
 if(!host||!s.row||s.focus){wall.remove();return}
 if(wall.parentElement!==host)host.prepend(wall);
 const stack=home&&host.querySelector(work?'[class*="composerStack-"]':'[class*="inputOutWrap-"]');
 const header=home?48:0;
 const bottom=stack&&host.dataset.yqDock==='bottom'?Math.min(stack.offsetHeight+12,host.clientHeight*.58):0;
 wall.style.top=header+'px';wall.style.bottom=bottom+'px';
 put(art,'data-home',home);
 Object.assign(art.style,model.wallpaper(s,home));
 const url='url("'+asset(s.row.hero)+'")';
 if(art.style.backgroundImage!==url)art.style.backgroundImage=url;
}
function layout(){
 frame=0;if(closed)return;
 const rail=document.querySelector(sidebar);
 if(rail){
  const col=rail.querySelector('div.flex-col.overflow-hidden')||rail.querySelector(':scope > div > div')||rail.firstElementChild||rail;
  const siblings=[...col.children].filter(n=>n!==slot);
  const foot=siblings.filter(n=>n.classList.contains('desktop-no-drag')).at(-1)||siblings.at(-1)||null;
  // The sidebar footer sometimes appears after its toolbar on a cold start.
  if(col!==slot.parentElement||slot.nextElementSibling!==foot)col.insertBefore(slot,foot);
 }
 if(rail)put(slot,'data-small',rail.clientWidth<166);
 const s=store.view;
 if(!s.row){releasePane();return}
 const selected=rail?.querySelector('[class*="surfaceSwitch-"] button:is([aria-selected="true"],[aria-pressed="true"],[class*="active-"])');
 const workspace=visible(':is(main,div)[class*="workspace-"]')||visible('main[class*="workbenchMain-"]');
 const daily=visible('#qianwen-left-panel')||visible('#qw-chat-content');
 work=!!(workspace&&(!daily||/工作|千问\s*Go/i.test(selected?.textContent||'')));
 const pane=work?workspace:daily;
 if(host!==pane){
  releasePane();host=pane;
  if(host)observerSize.observe(host);
 }
 if(!host)return;
 const welcome=visible('[class*="composerGreeting-"],[class*="guideComp-"],[data-snapshot-welcome="true"],#welcome-island-owner,[class*="homeInputContainer-"]',host);
 const messages=host.querySelector('[data-testid*="message-item"],[class*="messageItem"],[class*="answerItem"],[class*="chatMessage"],[class*="taskStep"],[class*="timelineItem"],[data-message-id],[class*="message-item"],[class*="questionItem"]');
 home=!messages&&!!welcome;
 const width=host.clientWidth;
 const compact=width<775||host.clientHeight<540;
 put(host,hostFlag,work?'work':'daily');
 put(host,'data-yq-scene',home?'home':'thread');
 put(host,'data-yq-dock',s.focus?'native':compact?'bottom':s.dock);
 put(host,'data-yq-layout',width<580?'small':compact?'mid':'wide');
 const title=home&&!s.focus&&visible('[class*="composerGreeting-"],[class*="topWrapper-"],[class*="guideContainer-"] h1,[data-snapshot-welcome] h1,#welcome-island-owner h1',host);
 const label=title&&!title.querySelector('button,a,input,[role=button]')?title:null;
 if(greeting&&label!==greeting)put(greeting,'data-yq-title',null);
 greeting=label;
 if(greeting)put(greeting,'data-yq-title',s.title);
 styleWall();
}
function schedule(){
 if(!frame&&!closed)frame=requestAnimationFrame(layout);
}
const observerSize=new ResizeObserver(schedule);
const observer=new MutationObserver(list=>{
 for(const m of list){
  if(m.target.closest?.('.yn-opening,#yanami-qw-gallery-backdrop,#yanami-qw-sidebar-slot,#yanami-qw-art-stage'))continue;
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
   put(root,'data-yn-qw-active',last?true:null);
   put(root,'data-yn-qw-mode',last?.appearance);
   put(root,'data-yn-qw-theme',last?.id);
   button.lastElementChild.textContent=last?.shortName||'千问原版';
 }
 if(s.row)root.style.setProperty('--yq-glass',(s.focus?100:s.look.glass)+'%');
 else root.style.removeProperty('--yq-glass');
 if(kind==='drag')styleWall();else layout();
}
const off=store.subscribe(sync);
function dispose(){
 if(closed)return;closed=true;clearEarly();
 observer.disconnect();observerSize.disconnect();cancelAnimationFrame(frame);
 document.removeEventListener('keydown',hotkey,true);
 window.removeEventListener('resize',schedule);
 opening.close();hide();off();store.close();releasePane();slot.remove();styles.remove();
 if(last)for(const k of Object.keys(last.tokens))root.style.removeProperty(k);
 for(const k of ['active','mode','theme'])put(root,'data-yn-qw-'+k,null);
 root.style.removeProperty('--yq-glass');
 window.removeEventListener('storage',receive);
 window.removeEventListener('pagehide',flush);
 for(const url of gallery.values())URL.revokeObjectURL(url);
 gallery.clear();delete window.__YANAMI_QW_V3__;
}
window.__YANAMI_QW_V3__={
 rev:CFG.rev,dispose,show,hide,
 status:()=>({id:store.view.id,duration:store.prefs.openingMs,acting:store.prefs.acting,enabled:store.prefs.opening,total:gallery.size,visible:!!slot.isConnected}),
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
observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-pressed','aria-selected','hidden']});
sync();
let touched=false;
function skipEarly(){touched=true}
for(const e of ['keydown','pointerdown','wheel'])window.addEventListener(e,skipEarly,{capture:true,passive:true,once:true});
function clearEarly(){for(const e of ['keydown','pointerdown','wheel'])window.removeEventListener(e,skipEarly,true)}
setTimeout(clearEarly,6000);
