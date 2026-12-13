/* Each cue is pinned to the original 720 × 405 composition, including on
   wide and split windows. The image and the light share a single camera. */
const openingCues = {
  '05':[114,153,25,45,'rain'],      // beaded hair clip
  '06':[475,132,75,44,'lantern'],  // brass hairpins
  '11':[656,128,68,40,'glass'],    // glass wind chime
  '12':[168,76,31,33,'maple'],     // blossom
  '19':[231,151,35,39,'vinyl'],    // headphone
  '35':[299,189,32,46,'lens'],     // rim of the magnifier
  '39':[325,83,31,44,'sea'],       // plumeria
  '40':[338,119,51,45,'night'],    // sleep mask
  '42':[161,146,30,44,'primary'],  // enamel clip
  '45':[462,95,55,43,'paper']      // pencil star
};
// Small original line drawings for the prologue and the signature stamp.
const openingMarks = {
  lens:'<circle cx="43" cy="41" r="27"/><circle cx="43" cy="41" r="21" opacity=".54"/><path d="M29 37q1-7 9-10M59 63l6 6 6-6-6-6M64 70l15 16q6 5 10-2 2-3-1-6L71 62"/><path class="yo-star" d="M47 29l3 9 9 3-9 3-3 10-3-10-9-3 9-3z"/>',
  lantern:'<path d="M25 38h51c-2 13-9 22-21 25v12l13 7H33l13-7V63Q28 58 25 38ZM30 38c-4-11 12-17 18-8q9-16 21-2l1 10M28 47q18 7 44 0M58 21l9-12M40 26c1-8-12-15-12-6q0 7 12 6M67 35l13-18"/><circle class="yo-star" cx="49" cy="20" r="6"/>',
  rain:'<path d="M12 50C20 5 80 5 88 50Q80 40 70 50Q60 40 50 50Q40 40 30 50Q20 40 12 50ZM30 50q2-22 20-35 18 13 20 35M50 10v66c0 14-18 14-18 0M17 62l-3 7m61-5-3 7m15-15-2 5"/>',
  glass:'<path d="M50 4v13M25 49c-2-41 52-41 50 0-12 8-38 8-50 0ZM25 49q25-8 50 0M50 46v15M42 61l17-2 4 27-17 3zM35 35q1-7 7-9M50 67l5 10"/>',
  maple:'<path d="M48 70l-28 4 5-9-15-13 15-1-5-25 18 12L50 9l12 29 18-12-5 25 15 1-15 13 5 9-28-4-3 22M50 30v40M32 43l18 19 18-19M32 58l18 9 18-9"/>',
  vinyl:'<circle cx="50" cy="50" r="38"/><circle cx="50" cy="50" r="15"/><circle class="yo-star" cx="50" cy="50" r="3"/><path d="M20 48q3-21 26-27M27 48q4-15 18-20M80 52q-2 21-26 27M73 52q-3 16-18 20"/>',
  sea:'<path d="M13 73q9-8 18 0t18 0 18 0 18 0M24 83q6-5 12 0t12 0M35 58a18 18 0 1 1 30 0M50 10v8M23 20l6 7M77 20l-6 7M11 44h9M80 44h9M21 63h58"/>',
  night:'<path d="M73 69Q34 74 32 24A32 32 0 1 0 73 69ZM63 13l4 13 13 4-13 4-4 13-4-13-13-4 13-4zM81 47v12M75 53h12"/>',
  primary:'<rect x="14" y="14" width="29" height="29"/><circle cx="69" cy="28" r="15"/><path d="M28 55L11 85h34zM55 55h30v30H55zM55 85l30-30"/>',
  paper:'<path d="M46 26q-19-10-34-4v54q20-6 38 4 19-10 38-4V42M50 31v48M23 39l14 2m-14 10 14 2m-14 10 12 1M59 57l4-15 20-27 8 6-20 28zM63 42l8 7M59 67l19-3"/>'
};
function openingSymbol(type) {
  return '<svg width="100%" height="100%" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+openingMarks[type]+'</svg>';
}
function openingSeal(node,wrap,fx,name) {
  const covers=node(wrap,'div','covers');
  for(const side of ['west','east'])node(covers,'div',side);
  const badge=node(wrap,'div','seal');
  const dial=node(badge,'div','dial');
  node(dial,'div','orbit').innerHTML='<svg width="100%" height="100%" viewBox="0 0 200 200" fill="none" stroke="currentColor"><circle cx="100" cy="100" r="89" opacity=".5" stroke-width=".8"/><circle cx="100" cy="100" r="81" stroke-width="2" stroke-dasharray="1.05 6.9"/><path stroke-width="2" stroke-linecap="round" d="M100 6a94 94 0 0 1 85 54M100 194a94 94 0 0 1-85-54"/><circle cx="185" cy="60" r="4" fill="currentColor"/><circle cx="15" cy="140" r="4" fill="currentColor"/></svg>';
  node(dial,'div','emblem').innerHTML=openingSymbol(fx);
  node(badge,'div','sceneTitle',name);
  for(const dir of ['a','b'])node(badge,'i','line '+dir);
}

function createOpening(store,asset) {
  let stop, pending=false, disposed=false, timer, unwatch, deadline, watcher;
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const once=Symbol.for('yanami.qianwen.intro.seen');
  function unarm(){
    pending=false;
    clearTimeout(deadline);clearTimeout(timer);watcher?.disconnect();unwatch?.();
    document.removeEventListener('visibilitychange',tryStart);
    for(const e of ['keydown','pointerdown','wheel'])window.removeEventListener(e,unarm,true);
  }
  function play(manual=true){
    unarm();
    stop?.();
    const s=store.view, row=s.row;
    if(disposed||!row||(!manual&&(s.focus||!store.prefs.opening||motion.matches)))return;
    const [x,y,ax,ay,fx]=openingCues[s.id];
    const wrap=document.createElement('div');
    wrap.className='yn-opening';
    wrap.dataset.scene=fx;
    wrap.dataset.ink=row.appearance;
    wrap.dataset.copy=row.dock.endsWith('left')?'left':'right';
    wrap.dataset.center=String(['40','45'].includes(s.id));
    wrap.dataset.theme=s.id;
    wrap.setAttribute('aria-hidden','true');
    const duration=store.prefs.openingMs;
    for(const [k,v] of Object.entries({
      base:row.tokens['--yn-canvas'],text:row.tokens['--yn-ink'],accent:row.tokens['--yn-accent'],
      shine:row.appearance==='dark'?'#ffe8ab':'#f7ac36',second:row.tokens['--yn-second'],
      x:ax+'%',y:ay+'%',run:duration+'ms',glintX:(100*x/720)+'%',glintY:(100*y/405)+'%'
    }))wrap.style.setProperty('--yo-'+k,v);
    const node=(parent,name,cls,text)=>{
      const n=document.createElement(name);n.className='yo-'+cls;
      if(text!==undefined)n.textContent=text;parent.appendChild(n);return n;
    };
    const pane=node(wrap,'div','pane'),stage=node(pane,'div','stage');
    const frame=node(stage,'div','frame'),camera=node(frame,'div','camera');
    const art=node(camera,'img','art');
    art.alt='';art.draggable=false;art.decoding='async';art.fetchPriority='high';
    const spark=node(camera,'div','spark');
    node(spark,'i','ray');node(spark,'i','ray');
    if(fx==='lens'){
      node(node(camera,'div','reflection'),'i','sheen');
      node(camera,'div','halo');
    }
    const radiance=node(camera,'div','radiance');
    node(radiance,'i','wave');node(radiance,'i','wave');
    // A second reflection follows the light in the illustration.
    const accents={
      rain:[431,181],lantern:[669,104],glass:[579,145],maple:[405,62],vinyl:[143,259],
      lens:[696,185],sea:[475,259],night:[619,42],primary:[168,186],paper:[507,171]
    };
    const [lx,ly]=accents[fx];
    const glow=node(camera,'div','glow');
    glow.style.left=(lx/7.2)+'%';glow.style.top=(ly/4.05)+'%';
    if(['sea','paper','glass','rain','primary'].includes(fx))node(glow,'i','ray');
    node(stage,'div','shade');
    const atmosphere=node(stage,'div','air');
    // Short-lived, deterministic particles. They animate entirely in CSS.
    const amount=fx==='rain'?23:fx==='maple'?8:fx==='primary'?6:12;
    for(let i=0;i<amount;i++){
      const m=node(atmosphere,'i','bit');
      const pos=(i*37+3)%99;
      m.style.setProperty('--px',pos+'%');
      m.style.setProperty('--py',((i*53+7)%97)+'%');
      m.style.setProperty('--sz',(3+(i*17)%7)+'px');
      m.style.setProperty('--wind',((i%2?1:-1)*(1+i%5))+'vw');
      m.style.setProperty('--wait',0.15+((i*11)%25)*.01);
      if(fx==='vinyl'&&i%4===0)m.textContent=i%8?'♪':'♫';
    }
    const copy=node(wrap,'div','copy');
    const byline=node(copy,'div','byline');
    const pins=node(byline,'span','pins');node(pins,'i','pin');node(pins,'i','pin');
    node(byline,'span','roman','ANNA  YANAMI');
    const title=node(copy,'div','name');
    [...'八奈见杏菜'].forEach((char,i)=>node(title,'span','letter',char).style.setProperty('--nth',i));
    const flourish=node(copy,'div','flourish');
    node(flourish,'div','stroke').innerHTML='<svg aria-hidden="true" viewBox="0 0 410 32" fill="none"><path pathLength="1" d="M5 24C63 10 229 3 309 14S387 25 398 14C405 6 390 2 383 13S403 28 407 8" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
    node(flourish,'span','sign').innerHTML=openingSymbol(fx);
    node(copy,'div','greeting',s.title);
    openingSeal(node,wrap,fx,row.shortName);
    node(wrap,'div','skip','点击跳过  /  Esc');
    let ended=false, expire, warmFrame, neck;
    function finish(){
      if(ended)return;
      ended=true;clearTimeout(expire);if(warmFrame)window.cancelAnimationFrame(warmFrame);
      document.removeEventListener('visibilitychange',hidden);
      window.removeEventListener('keydown',key,true);
      window.removeEventListener('pointerdown',early,true);
      window.removeEventListener('wheel',early,true);
      window.removeEventListener('pagehide',finish);
      motion.removeEventListener('change',motionChange);
      neck?.end();unsub();wrap.remove();if(stop===finish)stop=undefined;
    }
    function early(){if(!wrap.isConnected)finish()}
    function motionChange(){if(motion.matches)finish()}
    function key(e){
      if(e.key==='Escape'&&wrap.isConnected){e.preventDefault();e.stopImmediatePropagation();}
      finish();
    }
    function hidden(){if(document.hidden)finish()}
    const unsub=store.subscribe(()=>{if(store.view.id!==s.id||(!manual&&(store.view.focus||!store.prefs.opening)))finish()});
    stop=finish;
    window.addEventListener('keydown',key,true);
    window.addEventListener('pointerdown',early,true);
    window.addEventListener('wheel',early,{capture:true,passive:true});
    window.addEventListener('pagehide',finish);
    document.addEventListener('visibilitychange',hidden);
    motion.addEventListener('change',motionChange);
    wrap.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();finish()});
    wrap.addEventListener('animationend',e=>{if(e.target===wrap&&e.animationName==='yo-finish')finish()});
    expire=setTimeout(finish,manual?2600:950);
    art.src=asset(row.hero);
    // The host is laying out its first conversation while the image decodes.
    // Wait for a short, bounded run of stable frames before starting the score.
    // Prepare the first pose before starting the four-second clock.
    art.decode().then(()=>{
      if(ended||disposed||document.hidden){finish();return;}
      // A cold graphics context may take longer than image decoding. Keep
      // its bounded warm-up separate so a ready scene cannot time out on
      // the old image deadline. Interaction continues to cancel either step.
      clearTimeout(expire);
      expire=setTimeout(finish,1400);
      if(!motion.matches&&store.prefs.acting!==false){
        try{neck=mountActing(camera,art,s.id)}catch(e){console.warn('Yanami character animation unavailable',e.message)}
      }
      // A replay only needs to settle its own textures, not the host UI.
      const settle=manual?28:65,limit=manual?90:215;
      let last=performance.now(),steady=0;
      const initial=last;
      function warm(now){
        if(ended)return;
        steady=(now>last && now-last<21)?steady+1:0;
        last=now;
        if((steady>=3&&now-initial>settle)||now-initial>=limit){warmFrame=0;beginScene();return;}
        warmFrame=window.requestAnimationFrame(warm);
      }
      warmFrame=window.requestAnimationFrame(warm);
    }).catch(finish);
    function beginScene(){
      try{
        if(ended||disposed||document.hidden){finish();return}
        clearTimeout(expire);
        expire=setTimeout(finish,duration+300);
        // A non-modal top layer also works above a native Settings dialog.
        // It never focuses a control or suspends the app's normal startup.
        if(wrap.showPopover)wrap.setAttribute('popover','manual');
        (document.querySelector('#yanami-qw-gallery-backdrop[open]')||document.body).appendChild(wrap);
        if(wrap.showPopover)wrap.showPopover();
        neck?.start();
        // Match the final camera to the underlying hero instead of fading
        // between two displaced faces. Replays return to Settings in place.
        const hero=!manual&&document.querySelector('.yn-v4-art[data-home="true"]');
        if(hero&&s.look.home>0){
          const target=hero.parentElement.getBoundingClientRect();
          const begin=frame.getBoundingClientRect();
          if(target.width&&target.height&&begin.width&&begin.height){
            const natural=Math.max(begin.width,begin.height*16/9);
            const width=Math.max(target.width,target.height*16/9)*s.look.zoom/100;
            const x=target.left+(target.width-width)*s.look.x/100+width*ax/100;
            const y=target.top+(target.height-width*9/16)*s.look.y/100+width*9/16*ay/100;
            wrap.style.setProperty('--yo-dx',(x-begin.left-begin.width*ax/100)+'px');
            wrap.style.setProperty('--yo-dy',(y-begin.top-begin.height*ay/100)+'px');
            wrap.style.setProperty('--yo-end',String(width/natural));
            wrap.style.setProperty('--yo-rail',Math.max(0,target.left)+'px');
            wrap.style.setProperty('--yo-top',Math.max(0,target.top)+'px');
            wrap.classList.add('yo-docking');
          }
        }
      }catch{finish()}
    }
  }
  function tryStart(){
    if(!pending||document.hidden||disposed)return;
    if(!store.view.row)return;
    if(!store.prefs.opening||store.view.focus||motion.matches){unarm();return}
    const surface=document.querySelector('[data-yq-host][data-yq-scene=home]');
    if(!surface||!surface.getClientRects().length)return;
    play(false);
  }
  function arm(){
    if(disposed||window[once]||window.top!==window)return;
    window[once]=true;
    if(performance.getEntriesByType('navigation')[0]?.type==='reload'||motion.matches)return;
    pending=true;
    deadline=setTimeout(unarm,4200);
    const check=()=>{clearTimeout(timer);timer=setTimeout(()=>{timer=null;tryStart()},16)};
    watcher=new MutationObserver(()=>{if(!timer){timer=setTimeout(()=>{timer=null;tryStart()},24)}});
    watcher.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-yq-scene']});
    unwatch=store.subscribe(check);
    for(const e of ['keydown','pointerdown','wheel'])window.addEventListener(e,unarm,{capture:true,passive:true});
    document.addEventListener('visibilitychange',tryStart);
    tryStart();
  }
  return {arm,play,close(){disposed=true;unarm();stop?.()}};
}
