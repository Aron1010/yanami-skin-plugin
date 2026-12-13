/* This module is embedded unchanged in the desktop plug-in and offline preview.
   The persisted object contains only IDs, booleans and bounded numeric values. */
function createModel(catalog) {
  const rows = Object.values(catalog.variants).sort((a,b) => a.cardMeta.order - b.cardMeta.order);
  const byId = catalog.variants;
  const valid = id => typeof id === 'string' && Object.hasOwn(byId,id);
  const native = catalog.original.id;
  const times = [['07:00','11'], ['12:00','39'], ['17:00','19'], ['20:00','06'], ['23:00','40']];
  const limits = {home:[0,100], thread:[0,35], glass:[70,100], blur:[0,16], zoom:[100,200], x:[0,100], y:[0,100]};
  const clamp = (value, [min,max], fallback) => Number.isFinite(value) ? Math.min(max,Math.max(min,Math.round(value))) : fallback;
  function defaults(id) {
    const [x,y] = byId[id].tokens['--yn-position'].split(' ').map(v=>parseInt(v,10));
    return {home:100,thread:9,glass:id==='05'?94:100,blur:0,zoom:100,x,y,dock:'auto'};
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
      openingMs:[1600,2400,3400,4000].includes(value.openingMs)&&
        (value.openingCut===2||value.openingMs!==2400)?value.openingMs:4000,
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
  function wallpaper(s,home) {
    const a=s.look;
    return {backgroundPosition:a.x+'% '+a.y+'%', transformOrigin:a.x+'% '+a.y+'%',
      transform:'scale('+(a.zoom/100)+')',opacity:s.focus?0:(home?a.home:a.thread)/100,filter:a.blur?'blur('+a.blur+'px)':'none'};
  }
  return {normalize,state,resolve,wallpaper,rows,byId,native,defaults,limits,hhmm};
}

export {createModel};
