/* This module is embedded unchanged in the desktop plug-in and offline preview.
   The persisted object contains only IDs, booleans and bounded numeric values. */
function createModel(catalog) {
  const rows = Object.values(catalog.variants).sort((a,b) => a.cardMeta.order - b.cardMeta.order);
  const byId = catalog.variants;
  const valid = id => typeof id === 'string' && Object.hasOwn(byId,id);
  const native = catalog.original.id;
  const times = [['07:00','11'], ['12:00','39'], ['17:00','19'], ['20:00','06'], ['23:00','40']];
  const limits = {home:[0,100], thread:[0,100], glass:[70,100], blur:[0,16], zoom:[100,200], x:[0,100], y:[0,100]};
  const clamp = (value, [min,max], fallback) => Number.isFinite(value) ? Math.min(max,Math.max(min,Math.round(value))) : fallback;
  function defaults(id) {
    const [x,y] = byId[id].tokens['--yn-position'].split(' ').map(v=>parseInt(v,10));
    return {home:100,thread:clamp(byId[id].threadOpacity,limits.thread,36),glass:id==='05'?94:100,blur:0,zoom:100,x,y,dock:'auto'};
  }
  function normalize(raw, fallback=catalog.defaultTheme) {
    let value = raw;
    if(typeof value === 'string') { try { value=JSON.parse(value); } catch { value={}; } }
    if(!value || typeof value!=='object')value={};
    const choice = id => id===native || valid(id);
    const manual = choice(value.manual)?value.manual:choice(fallback)?fallback:catalog.defaultTheme;
    const pair = (id,scheme,alt) => valid(id) && byId[id].appearance===scheme ? id : alt;
    const list = Array.isArray(value.times) ? value.times.filter(a=>Array.isArray(a) && typeof a[0]==='string' &&
      /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(a[0]) && valid(a[1])).map(([t,id])=>[t,id]).slice(0,10) : [];
    const schedule = list.length && new Set(list.map(a=>a[0])).size===list.length ? list.sort((a,b)=>a[0].localeCompare(b[0])) : times.map(t=>t.slice());
    const looks={};
    for (const row of rows) {
      const obj = value.looks?.[row.id];
      if(!obj)continue;
      const spec=defaults(row.id);
      for (const [k,range] of Object.entries(limits))spec[k]=clamp(obj[k],range,spec[k]);
      if(['left','right','lower-left','lower-right'].includes(obj.dock))spec.dock=obj.dock;
      looks[row.id]=spec;
    }
    return {manual,mode:['system','clock'].includes(value.mode)?value.mode:'manual',day:pair(value.day,'light','11'),
      night:pair(value.night,'dark','06'),times:schedule,focus:value.focus===true,greeting:value.greeting===true,
      opening:value.opening!==false,acting:value.acting!==false,openingCut:2,
      openingMs:4000,
      favorites:rows.filter(r=>Array.isArray(value.favorites)&&value.favorites.includes(r.id)).map(r=>r.id),looks};
  }
  const hhmm = date => [date.getHours(),date.getMinutes()].map(i=>String(i).padStart(2,'0')).join(':');
  function resolve(p,date,dark) {
    if(p.mode==='system')return dark?p.night:p.day;
    if(p.mode==='clock')return (p.times.filter(t=>t[0]<=hhmm(date)).at(-1)||p.times.at(-1))[1];
    return p.manual;
  }
  function greeting(row,date,enabled) {
    if(!enabled)return row.copywriting.emptyStateTitle;
    const h=date.getHours();
    return h<6?'还醒着呀？分你半块巧克力。':h<11?'早呀，今天吃过早饭了吗？':h<14?'午休啦，去趟便利店吧？':
      h<17?'下午茶时间到了，要加一份吗？':h<20?'晚饭前，再一起坐一会儿吧。':h<23?'靠窗的座位，给你留着呢。':'就剩最后一口芭菲啦。';
  }
  function state(p,date,dark) {
    const id=resolve(p,date,dark),row=byId[id];
    if(!row)return {id:native,row:null};
    const look=p.looks[id]||defaults(id);
    return {id,row,look,title:greeting(row,date,p.greeting),dock:look.dock==='auto'?row.dock:look.dock,focus:p.focus};
  }
  function wallpaper(s,home,frame) {
    const a=s.look;
    const position=a.x+'% '+a.y+'%';
    let backgroundSize='cover',backgroundPosition=position;
    // The original hero composition is retained on new chat. On wide threads,
    // place the eyes in the space next to the text column. An explicit crop
    // always wins and narrow panes keep the normal centred cover.
    const anchor=s.row.threadAnchor, def=defaults(s.id);
    if(!home && anchor && frame && a.zoom===100 && a.x===def.x && a.y===def.y){
      const {width:w,height:h}=frame;
      if(w>0&&h>0){
        const [eyeX,eyeY,side]=anchor;
        const x=eyeX/720,y=eyeY/405;
        const t=Math.max(0,Math.min(1,(w-850)/350));
        const margin=.128+Math.min(.055,Math.max(0,(w-1240)/8000));
        const target=side==='left'?margin:1-margin;
        const cover=Math.max(w,h*16/9);
        const needed=w*(side==='left'?(1-target)/(1-x):target/x);
        const draw=Math.ceil(cover+t*(Math.min(cover*1.62,Math.max(needed,cover))-cover));
        const height=draw*9/16;
        const left=(w-draw)*a.x/100,top=(h-height)*a.y/100;
        const dx=Math.min(0,Math.max(w-draw,w*target-draw*x));
        const eyeHeight=['40','45'].includes(s.id) ? .33 : .39;
        const dy=Math.min(0,Math.max(h-height,h*eyeHeight-height*y));
        if(t>0){
          backgroundSize=draw+'px auto';
          backgroundPosition=(left+(dx-left)*t)+'px '+(top+(dy-top)*t)+'px';
        }
      }
    }
    return {backgroundSize,backgroundPosition,transformOrigin:position,
      transform:'scale('+(a.zoom/100)+')',opacity:s.focus?0:(home?a.home:a.thread)/100,filter:a.blur?'blur('+a.blur+'px)':'none'};
  }
  return {normalize,state,resolve,wallpaper,rows,byId,native,defaults,limits,hhmm};
}

function createStore(model, initial, save) {
  const system=window.matchMedia('(prefers-color-scheme: dark)');
  const listeners=new Set();
  let prefs=model.normalize(initial), saved=prefs, timer, active=false, dirty=false, stopped=false;
  let error='', clock=0, now=new Date(), view=model.state(prefs,now,system.matches);
  function notify(kind) {
    now=new Date();
    view=model.state(prefs,now,system.matches);
    for(const fn of listeners)fn(kind);
  }
  function tick() {
    const next=model.state(prefs,new Date(),system.matches);
    if(next.id!==view.id || next.title!==view.title)notify('clock');
    clearTimeout(clock);
    if(!stopped && (prefs.mode==='clock'||prefs.greeting))clock=setTimeout(tick,60100-Date.now()%60000);
  }
  function set(next,kind='change') {
    prefs=model.normalize({...prefs,...next}); dirty=true; error='';
    notify(kind);
    clearTimeout(timer);
    if(kind==='drag') timer=setTimeout(flush,230);
    else void flush();
    if(kind!=='drag')tick();
  }
  async function flush() {
    clearTimeout(timer);
    if(active||!dirty)return;
    active=true;
    try {
      while(dirty) {
        const candidate=prefs; dirty=false;
        let ok=false;
        try {ok=await save(JSON.stringify(candidate));} catch {}
        if(ok)saved=candidate;
        else if(!dirty && !stopped){
          prefs=saved;
          error='未能保存设置，已回到上次保存的状态。';
          notify('rollback'); tick();
        }
      }
    } finally {active=false;}
  }
  function receive(data) {
    if(active||dirty||stopped)return;
    const next=model.normalize(data);
    if(JSON.stringify(next)===JSON.stringify(saved))return;
    prefs=saved=next; error='';notify('remote');tick();
  }
  system.addEventListener('change',tick);
  document.addEventListener('visibilitychange',tick);
  window.addEventListener('focus',tick);
  tick();
  return {get prefs(){return prefs}, get view(){return view},get error(){return error},model,set,flush,receive,
    subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)},
    select(id){set({manual:id,mode:'manual'})},
    edit(patch,kind){if(view.row)set({looks:{...prefs.looks,[view.id]:{...view.look,...patch}}},kind)},
    close(){void flush();stopped=true;clearTimeout(clock);listeners.clear();
      system.removeEventListener('change',tick);document.removeEventListener('visibilitychange',tick);window.removeEventListener('focus',tick);}
  };
}
