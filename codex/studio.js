(function(CFG){
"use strict";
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

/* Character cels are drawn in the 720 x 405 design space. Each drawing has its
   own silhouette, neck joint, lid contours, mouth and foreground holdouts.
   The full resolution illustration stays intact under the moving layers. */
const actingSheets = {
 '35': {
   joint:[225,253,5.4,-4,1], box:[104,0,410,319],
   head:'M126 -14H360L380 181L389 210L380 279L340 298L303 289L264 292L216 300L173 278L118 250Z',
   front:'M0 0H116V127Q140 132 126 147Q137 154 130 161Q136 170 130 178Q140 190 116 199V405H0Z',
   eyes:[
     ['M174 177L180 174L184 171Q208 172 222 185L220 201Q201 208 184 198L176 190Z',177,180,219,186,14,18,'#e9bfa5','#e9bfa5'],
     ['M253 195Q264 187 282 190L298 193L306 205Q300 226 273 224L255 220Q248 210 253 195Z',255,198,303,204,13,20,'#b58f83','#e1bba3']
   ],
   mouth:[221.1,248.5,36,23,17.5,'#e8bea6'], cheeks:[[190,211],[258,229]]
 },
 '06': {
   joint:[548,232,-4.8,3,1],box:[354,0,692,299],
   head:'M412 -14H573L601 75L635 140L643 196L653 248L574 263L552 273L493 254L386 260Z',
   front:'M538 254L554 243Q562 236 575 224Q594 214 590 205Q593 200 604 198L615 197L620 200L629 213L632 250L593 294H544Z M605 0H700V181L663 177L642 104L621 85Z',
   eyes:[
    ['M482 185L488 177L494 170Q508 164 520 171L525 174L521 191L506 195Q492 197 482 185Z',484,185,522,174,10,15,'#f2bf9f','#f1bea2'],
    ['M555 165Q562 155 573 154L586 151L598 159Q597 176 576 178L562 177Z',557,165,596,160,9,14,'#efb89c','#f0bca0']
   ],
   mouth:[552,219,32,16,-15,'#f0bfa2'],cheeks:[[510,200],[580,188]]
 },
 '05': {
   joint:[216,267,4.8,-3,1],box:[0,0,344,317],
   head:'M21 -14H284L322 133L340 193L324 232L300 246L295 276L263 302L222 289L160 279L102 283L34 262L4 204Z',
   eyes:[
    ['M164 220L171 210Q177 205 189 202Q202 198 216 199L219 210L212 224Q185 233 164 220Z',168,218,216,206,10,12,'#ce9d8a','#d6a896'],
    ['M253 201Q257 188 267 184L277 181L285 189Q283 213 263 212L257 210Z',256,200,283,189,9,14,'#c59a88','#d1a48f']
   ],
   mouth:[243,261.4,35,17,-15,'#cda18f'],cheeks:[[198,235],[271,221]]
 },
 '11': {
   joint:[501,217,-5.1,4,1],box:[334,0,648,271],
   head:'M388 -20H616L645 113L639 188L595 221L537 241L504 243L475 237L414 260L349 202L347 110Z',
   eyes:[
    ['M434 181L440 170Q452 163 462 165L465 179Q447 193 434 181Z',435,180,463,168,7,12,'#ffe9db','#ffeada'],
    ['M488 154Q491 142 508 139L523 137L536 143L526 157Q508 163 493 162Z',491,152,533,143,8,11,'#ffe0cf','#ffead9']
   ],
   mouth:[494.5,202.4,31,14,-23,'#fbe8d7'],cheeks:[[461,193],[518,169]]
 },
 '12': {
   joint:[232,137,5.1,-2,0],box:[103,0,327,207],
   head:'M171 7H274L306 76L293 134L270 153L251 165L204 159L149 193L129 128L128 35Z',
   front:'M267 135Q267 118 283 121Q293 124 291 132L337 180L294 190L271 143Z',
   eyes:[
    ['M212 110L220 101L234 95L238 100L236 111Q220 118 212 110Z',214,110,235,99,5,9,'#f5be8c','#ffd19e'],
    ['M253 94L259 87L267 85L269 92L266 102L257 105Z',254,94,268,91,6,10,'#ffd29e','#ffd19e']
   ],
   mouth:[253.6,126.3,17.5,12,-15,'#ffd19c'],cheeks:[[230,118],[266,108]]
 },
 '19': {
   joint:[270,187,4.9,-2,-1],box:[72,0,348,225],
   head:'M218 -15L306 -12L346 80L339 161L321 184L308 204L266 197L237 218L151 189L83 180L149 85Z',
   eyes:[['M269 138Q274 130 284 127L297 124L301 130L297 151Q281 153 269 138Z',272,137,299,130,5,14,'#f9bea2','#fbc3a2']],
   mouth:[309.1,176.8,14,16,1,'#ffc9aa'],cheeks:[[283,154]]
 },
 '39': {
   joint:[232,249,-4.6,4,0],box:[58,0,416,312],
   head:'M104 -14H396L405 192L344 208L321 231L269 280L224 265L173 302L72 227Z',
   front:'M36 53L92 58L108 75Q101 84 88 82L75 98L82 143L51 208L0 217V125Z',
   eyes:[
    ['M168 198L173 184L195 177L207 175L216 185L212 204Q185 214 168 198Z',170,197,213,184,9,15,'#dfac96','#ffe5cf'],
    ['M250 177L256 168L269 166L284 176Q280 199 255 196Z',252,179,281,176,11,15,'#dfa990','#e6b7a1']
   ],
   mouth:[242.8,235.4,36,25,-10,'#ffe3cc'],cheeks:[[198,216],[268,202]]
 },
 '40': {
   joint:[371,277,-4.6,3,1],box:[135,0,560,329],
   head:'M190 -20H485L540 215L496 267L438 251L404 281L388 299L334 286L307 271L239 286L143 243Z',
   front:'M401 293L398 275Q405 252 432 272L465 263L501 288L498 320H411Z',
   eyes:[
    ['M295 232L300 219L323 209L342 206L350 215L342 234Q315 245 295 232Z',298,230,346,212,9,15,'#f3bea0','#f9c8aa'],
    ['M388 203L395 193L409 188L421 186L430 193L425 211Q404 223 393 215Z',390,202,428,194,10,17,'#efb393','#f7c2a5']
   ],
   mouth:[381,266,40,31,-13,'#f5c2a4'],cheeks:[[325,247],[413,225]]
 },
 '42': {
   joint:[226,217,5.4,-3,1],box:[35,0,351,295],
   head:'M111 -8H287L334 135L334 239L277 269L246 240L214 237L184 254L133 295L41 245L49 153Z',
   eyes:[
    ['M175 179L178 166L186 158L209 153L218 164L216 182Q191 191 175 179Z',177,177,214,163,7,14,'#ffe4ca','#ffe7d3'],
    ['M249 153L255 146L264 141L274 149L268 169L255 170Z',250,153,273,151,9,17,'#ffe8d2','#ffe5cb']
   ],
   mouth:[247.4,205.1,34,11,-10,'#ffe6ce',true],cheeks:[[202,194],[268,177]]
 },
 '45': {
   joint:[407,272,4.2,-4,1],box:[202,0,590,348],
   head:'M274 -10H516L574 171L555 224L486 246L459 284L431 308L370 293L310 284L273 298L224 246Z',
   front:'M437 312L437 290L454 264L476 249L486 230L479 222L490 209L501 214L522 249L501 305Z',
   eyes:[
    ['M334 228L342 214L365 201L384 202L388 212L382 224Q348 239 334 228Z',336,228,385,207,10,13,'#ffdabd','#ffe2c8'],
    ['M426 196L435 182L465 178L485 192L475 206Q449 210 433 206Z',429,193,482,192,9,14,'#ffdabe','#ffe1c9']
   ],
   mouth:[422.4,256.2,52,13,-15,'#ffe2c7',true],cheeks:[[361,243],[456,218]]
 }
};

// A neck joint carries the face, bangs and hat. A separate foreground cel
// holds a hand, door or snack at its original position. Only this opening
// owns the backing layers. No changes to theme or host assets are necessary.
function mountActing(camera,art,id){
  const spec=actingSheets[id];
  if(!spec||!art.naturalWidth)return;
  const [px,py,degrees,dx,dy]=spec.joint;
  const [x0,y0,x1,y1]=spec.box;
  const w=x1-x0,h=y1-y0;
  const put=(parent,tag,cls)=>{
    const element=document.createElement(tag);
    element.className=cls;
    parent.appendChild(element);
    return element;
  };
  const place=(el,x,y,a,b)=>Object.assign(el.style,{position:'absolute',left:x/7.2+'%',top:y/4.05+'%',width:a/7.2+'%',height:b/4.05+'%'});
  const stage=document.createElement('div');
  stage.className='ya-rig';
  const head=put(stage,'div','ya-head');
  const deg=v=>v+'deg';
  head.style.transformOrigin=(px/7.2)+'% '+(py/4.05)+'%';
  for(const [key,value] of Object.entries({tilt:deg(degrees),lean:deg(-degrees*.28),rest:deg(degrees*.74),
    lift:-Math.min(2.6,h*.009)/4.05+'%',shift:dx/7.2+'%',sink:(dy+1)/4.05+'%'}))head.style.setProperty('--ya-'+key,value);
  const scale=art.naturalWidth>=1920?4:2;
  function layer(parent,shape,falloff,cls){
    const canvas=put(parent,'canvas',cls);
    place(canvas,x0,y0,w,h);
    canvas.width=w*scale;canvas.height=h*scale;
    const c=canvas.getContext('2d');if(!c)throw Error('2D context unavailable');
    c.setTransform(scale,0,0,scale,-x0*scale,-y0*scale);
    c.save();
    c.fillStyle='black';
    if(falloff)c.filter='blur('+falloff*scale+'px)';
    c.fill(new Path2D(shape));
    c.restore();
    c.globalCompositeOperation='source-in';
    c.drawImage(art,0,0,720,405);
    return canvas;
  }
  let neck;
  try{neck=attachNeck(stage,head,art,spec,place)}catch{neck=null}
  if(!neck){
    head.style.setProperty('--ya-lean',deg(-degrees*.13));
    head.style.setProperty('--ya-tilt',deg(degrees*.47));
    head.style.setProperty('--ya-rest',deg(degrees*.35));
    layer(head,spec.head,4,'ya-cel');
    if(spec.front)layer(stage,spec.front,1.2,'ya-still');
  }

  // Each frame is a distinct ink drawing. The iris stays round behind
  // advancing upper and lower eyelids. The lash tips rise with the smile.
  function eyelid(c,eye,amount,side) {
    if(amount===0)return;
    const [contour,x,y,end,bottom,up,down,topTone,baseTone]=eye;
    const len=Math.hypot(end-x,bottom-y),angle=Math.atan2(bottom-y,end-x);
    const outer=side===0;

    c.save();
    const boundary=new Path2D(contour);
    c.clip(boundary);
    c.translate(x,y);c.rotate(angle);
    const height=up+down;
    const ink=id==='45'?'#51372e':id==='11'?'#392731':'#201827';
    const grad=c.createLinearGradient(0,-up*1.33,0,down*.95);
    grad.addColorStop(0,topTone);grad.addColorStop(1,baseTone);
    c.fillStyle=grad;
    // The hat casts a single band across both eyes, independent of lid angle.
    const local=(a,b)=>[(a-x)*Math.cos(angle)+(b-y)*Math.sin(angle),
      (b-y)*Math.cos(angle)-(a-x)*Math.sin(angle)];
    if(id==='39'){
      const band=c.createLinearGradient(...local(225,190),...local(225,199));
      band.addColorStop(0,'#dfac96');band.addColorStop(.44,'#e5b29c');
      band.addColorStop(.63,'#ffe1c6');band.addColorStop(1,'#ffe5cd');
      c.fillStyle=band;
    }else if(id==='35'&&!outer){
      const lens=c.createLinearGradient(...local(284,183),...local(273,224));
      lens.addColorStop(0,'#967465');lens.addColorStop(.54,'#cca693');
      lens.addColorStop(1,'#dbb49b');
      c.fillStyle=lens;
    }
    const tone=c.fillStyle;
    const close=down*.59;
    const rim=amount*close;
    const arch=-(up*1.74)*(1-amount)-height*.32*amount;
    const lower=down*1.95*(1-amount)-height*.32*amount;
    c.beginPath();c.moveTo(-len,-height*2);c.lineTo(2*len,-height*2);
    c.lineTo(2*len,rim);c.lineTo(len,rim);
    c.quadraticCurveTo(len*.46,rim+arch,0,rim);c.lineTo(-len,rim);c.closePath();c.fill();
    c.beginPath();c.moveTo(-len,height*2);c.lineTo(-len,rim);c.lineTo(0,rim);c.quadraticCurveTo(len*.46,rim+lower,len,rim);
    c.lineTo(len*2,rim);c.lineTo(len*2,height*2);c.closePath();c.fill();
    if(amount>=.999)c.fillRect(-len,-height*2,len*3,height*4);
    // Continue the lens highlight and the dappled straw shadow over the closed lid.
    if(amount>=.875&&id==='35'&&!outer){
      const reflection=c.createLinearGradient(...local(255,204),...local(279,214));
      for(const [t,a] of [[0,0],[.43,.25],[.58,.23],[1,0]])reflection.addColorStop(t,'rgba(255,240,199,'+a+')');
      c.fillStyle=reflection;c.fillRect(-len,-height*2,3*len,height*4);
    }
    if(amount>=.875&&id==='39'){
      c.fillStyle='#ffebcb9c';
      for(let i=0;i<16;i++){
        const [u,v]=local(172+7.1*i,191.5+(i%2)*.7);
        c.beginPath();c.ellipse(u,v,1.55,.67,-angle+.26,0,Math.PI*2);c.fill();
      }
    }
    c.restore();
    // Feather the painted edge without blurring the moving lash line.
    c.save();c.translate(x,y);c.rotate(angle);c.strokeStyle=tone;
    const edge=new Path2D();
    edge.addPath(boundary,new DOMMatrix().rotate(-angle*180/Math.PI).translate(-x,-y));
    c.lineJoin='round';
    for(const [width,alpha] of [[4,.14],[2,.28],[1,.48]]){
      c.lineWidth=width;c.globalAlpha=alpha*Math.min(1,amount*3);c.stroke(edge);
    }
    c.restore();
    c.save();c.translate(x,y);c.rotate(angle);
    const thick=Math.max(1.3,Math.min(3.5,len*.076));
    c.fillStyle=ink;
    c.beginPath();
    c.moveTo(0,rim+.4);
    c.quadraticCurveTo(len*.46,rim+arch-thick,len,rim+.4);
    c.quadraticCurveTo(len*.46,rim+arch+thick*.93,0,rim+.4);
    c.fill();
    if(!outer){c.translate(len,0);c.scale(-1,1)}
    c.beginPath();
    c.moveTo(len*.28,rim+arch*.36+thick*.42);
    c.quadraticCurveTo(len*.1,rim+thick*.4,-len*.05,rim-thick*.85);
    c.quadraticCurveTo(len*.1,rim-thick*.1+arch*.13,len*.28,rim+arch*.36-thick*.5);c.fill();
    c.beginPath();
    c.moveTo(len*.21,rim+arch*.33);c.lineTo(len*.105,rim+arch*.18-1.5*thick);c.lineTo(len*.16,rim+arch*.23);c.fill();
    c.restore();
  }
  function jaw(c,open){
    const [x,y,width,height,rotation,skin,thin]=spec.mouth;
    // The last cel reveals the original painting and its tooth highlights.
    if(open===1&&!thin)return;
    const r=width/2;
    c.save();c.translate(x,y);c.rotate(rotation*Math.PI/180);
    const shadow=c.createRadialGradient(0,0,.1,0,0,r*1.5);
    shadow.addColorStop(0,skin);shadow.addColorStop(.73,skin);shadow.addColorStop(1,skin+'00');
    c.save();c.scale(1,(height*.62+3)/r);c.fillStyle=shadow;
    c.fillRect(-r*1.55,-r*1.55,r*3.1,r*3.1);c.restore();
    const s=thin?open:open*.96;
    const edgeY=-(thin?.12:.22)*height-height*.09*s;
    const edgeX=r*(.65+.35*s);
    const center=edgeY+height*(.12+.24*(1-s));
    c.lineCap='round';c.lineJoin='round';c.lineWidth=Math.max(.52,r*.043);
    c.strokeStyle=id==='42'?'#242029':'#622e34';
    const curve=()=>{c.moveTo(-edgeX,edgeY);c.quadraticCurveTo(0,center,edgeX,edgeY)};
    c.beginPath();curve();
    if(s<.05||thin){
      if(thin){
        c.beginPath();c.moveTo(-edgeX,edgeY);
        c.bezierCurveTo(-edgeX*.7,edgeY+height*(.16+.44*s),edgeX*.65,edgeY+height*(.2+.48*s),edgeX,edgeY);
      }
      c.stroke();c.restore();return;
    }
    const floor=center+height*(s*.80-.095);
    c.bezierCurveTo(edgeX*.95,floor+height*s*.32,-edgeX*.95,floor+height*s*.32,-edgeX,edgeY);
    c.closePath();c.fillStyle='#652d39';c.fill();c.stroke();
    c.clip();
    c.fillStyle='#d77877';
    c.beginPath();c.ellipse(0,floor,edgeX*1.06,height*.57*s,0,0,Math.PI*2);c.fill();
    c.fillStyle='#f29b94';c.beginPath();c.ellipse(-edgeX*.15,floor+.17*height*s,edgeX*.86,height*.47*s,0,0,2*Math.PI);c.fill();
    c.fillStyle='#fff7e8';c.beginPath();c.moveTo(-edgeX*.68,edgeY);c.quadraticCurveTo(0,center+height*s*.24,edgeX*.7,edgeY);c.fill();
    c.restore();
  }
  function sheet(name,rect,steps,paint){
    const [x,y,width,height]=rect;
    const slot=put(head,'div','ya-slot');place(slot,x,y,width,height);
    const atlas=put(slot,'canvas','ya-'+name);
    const density=3;
    atlas.width=width*density;atlas.height=height*density*(steps+1);
    atlas.style.height=((steps+1)*100)+'%';
    atlas.style.setProperty('--ya-last',(-100*steps/(steps+1))+'%');
    const c=atlas.getContext('2d');
    for(let i=0;i<=steps;i++){
      c.save();
      c.setTransform(density,0,0,density,-x*density,(height*i-y)*density);
      c.beginPath();c.rect(x,y,width,height);c.clip();
      paint(c,i/steps);c.restore();
    }
  }
  for(const [i,e] of spec.eyes.entries()){
    const [,x,y,x2,y2,up,down]=e;
    sheet('blink',[x-9,Math.min(y,y2)-up-9,x2-x+18,Math.abs(y2-y)+up+down+22],8,
      (c,t)=>eyelid(c,e,t,i));
  }
  const [x,y,width,height]=spec.mouth;
  sheet('jaw',[Math.floor(x-width*.84),Math.floor(y-height-9),Math.ceil(width*1.72),height*2+18],12,jaw);
  for(const [a,b] of spec.cheeks){
    const cheek=put(head,'i','ya-cheek');
    place(cheek,a-width*.48,b-width*.2,width*.96,width*.39);
  }
  // Keep the specular cues attached to the same joint as the hat.
  camera.insertBefore(stage,art.nextSibling);
  const moving=['.yo-spark','.yo-radiance'];
  if(id==='35')moving.push('.yo-reflection','.yo-halo');
  for(const selector of moving){
    const n=camera.querySelector(selector);if(n)head.appendChild(n);
  }
  return neck;
}

// A small indexed joint mesh, local to the actor. The centre of the head
// rotates rigidly with the neck. The shoulder, hair tips and hand contacts
// use a smooth falloff to their own rest joints. No full-frame readbacks.
function attachNeck(stage,head,art,spec,place){
  const [left,top,right,bottom]=spec.box;
  const [px,py]=spec.joint;
  const w=right-left,h=bottom-top;
  const canvas=document.createElement('canvas');
  const d=art.naturalWidth<1600?1:Math.min(4,Math.max(2,Math.ceil(Math.max(innerWidth/720,innerHeight/405)*devicePixelRatio)));
  canvas.className='ya-skin';
  canvas.width=w*d;canvas.height=h*d;
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
  if(!gl)return null;
  function shader(type,source){
    const s=gl.createShader(type);
    gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,`#version 300 es
    layout(location=0) in vec3 joint;
    uniform vec4 pose;
    uniform vec4 crop;
    uniform vec2 pivot;
    out vec2 uv;
    void main(){
      uv=(joint.xy-crop.xy)/crop.zw;
      vec2 q=joint.xy-pivot;
      float a=pose.x*joint.z;
      vec2 rotated=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
      vec2 p=pivot+rotated+pose.yz*joint.z;
      vec2 clip=(p-crop.xy)/crop.zw;
      gl_Position=vec4(2.0*clip.x-1.0,1.0-2.0*clip.y,0.,1.);
    }`));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    uniform sampler2D paint;
    in vec2 uv;
    out vec4 colour;
    void main(){colour=texture(paint,uv);}`));
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Neck shader link');
  gl.useProgram(program);
  const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
  const backing=document.createElement('canvas');backing.width=w*d;backing.height=h*d;
  const paint=backing.getContext('2d',{alpha:false});
  const rx=art.naturalWidth/720,ry=art.naturalHeight/405;
  paint.imageSmoothingQuality='medium';
  paint.drawImage(art,left*rx,top*ry,w*rx,h*ry,0,0,w*d,h*d);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,backing);
  // Only the low-resolution joint weights need a CPU readback.
  const weights=document.createElement('canvas');weights.width=w;weights.height=h;
  const c=weights.getContext('2d',{willReadFrequently:true});
  c.setTransform(1,0,0,1,-left,-top);
  c.filter='blur(13px)';c.fill(new Path2D(spec.head));
  if(spec.front){
    c.globalCompositeOperation='destination-out';
    c.filter='blur(8px)';c.fill(new Path2D(spec.front));
  }
  const mask=c.getImageData(0,0,w,h).data;
  const nx=Math.ceil(w/3),ny=Math.ceil(h/3);
  const pts=[],tris=[];
  const ramp=t=>{const v=Math.min(1,Math.max(t,0));return v*v*(3-2*v)};
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const u=i*w/nx,v=j*h/ny;
    const ix=Math.min(w-1,Math.round(u)),iy=Math.min(h-1,Math.round(v));
    const weight=mask[(iy*w+ix)*4+3]/255;
    const edge=ramp(Math.min(u,w-u,h-v)/30)*ramp(v/24);
    pts.push(left+u,top+v,edge*ramp((weight-.05)/.83));
    if(i<nx&&j<ny){
      const a=j*(nx+1)+i,b=a+nx+1;
      tris.push(a,b,a+1,a+1,b,b+1);
    }
  }
  const vert=gl.createBuffer(),idx=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vert);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(pts),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,idx);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(tris),gl.STATIC_DRAW);
  gl.uniform4f(gl.getUniformLocation(program,'crop'),left,top,w,h);
  gl.uniform2f(gl.getUniformLocation(program,'pivot'),px,py);
  const loc=gl.getUniformLocation(program,'pose');
  const total=tris.length;
  gl.uniform4f(loc,0,0,0,0);
  gl.drawElements(gl.TRIANGLES,total,gl.UNSIGNED_SHORT,0);
  gl.flush();
  let frame=0,done=false,last;
  function draw(){
    if(done)return;
    const style=getComputedStyle(head),transform=style.transform;
    if(transform===last)return;
    last=transform;
    const m=transform==='none'?new DOMMatrix():new DOMMatrix(transform);
    const scale=720/parseFloat(style.width);
    gl.uniform4f(loc,Math.atan2(m.b,m.a),m.e*scale,m.f*scale,0);
    gl.drawElements(gl.TRIANGLES,total,gl.UNSIGNED_SHORT,0);
  }
  function tick(){
    if(!canvas.isConnected||done)return;
    draw();frame=requestAnimationFrame(tick);
  }
  place(canvas,left,top,w,h);
  stage.insertBefore(canvas,head);
  function end(){
    if(done)return;
    done=true;cancelAnimationFrame(frame);
    gl.deleteTexture(tex);gl.deleteBuffer(vert);gl.deleteBuffer(idx);gl.deleteProgram(program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.remove();
  }
  canvas.addEventListener('webglcontextlost',()=>{if(!done){head.style.animation='none';end()}},{once:true});
  return {start(){tick()},end};
}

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
  const once=Symbol.for('yanami.codex.intro.seen');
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
        (document.querySelector('#yanami-cx-gallery-backdrop[open]')||document.body).appendChild(wrap);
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
    const surface=document.querySelector('[data-yc-host][data-yc-scene]');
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
    watcher.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-yc-scene']});
    unwatch=store.subscribe(check);
    for(const e of ['keydown','pointerdown','wheel'])window.addEventListener(e,unarm,{capture:true,passive:true});
    document.addEventListener('visibilitychange',tryStart);
    tryStart();
  }
  return {arm,play,close(){disposed=true;unarm();stop?.()}};
}

/* Native settings panel and the offline demo share this component and state.
   All strings rendered as markup come from the packaged catalogue or fixed labels. */
function mountStudio(root,store,asset,opening) {
  const {rows,byId,native,defaults,limits,wallpaper}=store.model;
  const esc=value=>String(value).replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[v]));
  const $=s=>root.querySelector(s);
  const paths={
    film:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM7 3v18M17 3v18M3 9h4m10 0h4M3 15h4m10 0h4M7 12h10',
    play:'M6 4v16l14-8Z',
    heart:'M20.8 5.9a5.4 5.4 0 0 0-7.6 0L12 7.1l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6l8.8 8 8.8-8a5.4 5.4 0 0 0 0-7.6Z',
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    reset:'M4 10a8.5 8.5 0 1 1 2 8M4 4v6h6',
    adjust:'M3 6h4m5 0h9M3 18h9m5 0h4M7 4h5v4H7zM12 16h5v4h-5z',
    time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 6v6l4 2',
    check:'m5 12 4.5 4.5L19 7', sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    moon:'M20.5 14A8.8 8.8 0 0 1 10 3.5 8.8 8.8 0 1 0 20.5 14Z',
    dice:'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3ZM8 8h.2M12 12h.2M16 16h.2',
    close:'M6 6l12 12M6 18 18 6',plus:'M5 12h14M12 5v14',arrow:'M5 12h14M13 6l6 6-6 6',
    eye:'M2 12q10-15 20 0-10 15-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    picture:'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3ZM3 17l5-5 3 3 5-6 5 6M8 8h.3',
    arrowUp:'M12 19V5M6 11l6-6 6 6'
  };
  const icon=id=>'<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(id==='dice'?2.6:1.8)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[id]+'"/></svg>';
  let expanded=false,tab='gallery', filter='all',scene='home',drag, message='',msgTimeout;
  const button=(action,text,cls='',pressed,extra='')=>'<button type="button" class="'+cls+'" data-action="'+action+'" '+
    (pressed===undefined?'':'aria-pressed="'+pressed+'" ')+extra+'>'+text+'</button>';
  const tags={manual:'手动',system:'跟随系统',clock:'按时段'};
  const style=(el,row)=>{for(const [name,val] of Object.entries(row.tokens))if(name.startsWith('--yn-'))el.style.setProperty(name,val)};
  const switcher=(field,text,tip)=>button('toggle:'+field,'<span><strong>'+text+'</strong><small>'+tip+'</small></span><i aria-hidden="true"></i>','ys-switch',store.prefs[field]);
  const opts=(id,scheme)=>rows.filter(r=>!scheme||r.appearance===scheme).map(r=>'<option value="'+r.id+'" '+(r.id===id?'selected':'')+'>'+esc(r.shortName)+'</option>').join('');
  function announce(text) {
    message=text;
    const el=$('.ys-note span');
    if(el)el.textContent=store.error||message;
    clearTimeout(msgTimeout);
    msgTimeout=setTimeout(()=>{message='';if($('.ys-note span'))$('.ys-note span').textContent=store.error},2800);
  }
  function preview(s) {
    const row=s.row,home=scene==='home';
    if(!row)return '<section class="ys-original">'+icon('picture')+'<div><strong>Codex 原版</strong><small>已恢复 Codex 自带的外观。选择下方任意一张，重新启用主题。</small></div></section>';
    return '<section class="ys-demo '+(tab==='adjust'?'ys-large':'')+'" data-side="'+(s.dock.endsWith('left')?'left':'right')+'" data-low="'+s.dock.startsWith('lower')+'" data-scene="'+scene+'">'+
      '<div class="ys-paper"><div class="ys-wall"></div></div>'+
      '<div class="ys-scene">'+button('scene:home','首页','',home)+button('scene:thread','对话','',!home)+'</div>'+
      '<div class="ys-example">'+(home?'<div class="ys-hello">'+esc(s.title)+'</div>':
        '<div class="ys-q">给今天的手账起个名字吧。</div><div class="ys-a">「汽水还没喝完的夏天」</div>')+
      '<div class="ys-composer"><span>'+esc(row.copywriting.composerPlaceholder)+'</span><i>'+icon('arrowUp')+'</i></div></div>'+
      (s.focus?'<span class="ys-focused">专注模式</span>':'')+'</section>';
  }
  function card(row) {
    const active=row.id===store.view.id,fav=store.prefs.favorites.includes(row.id),mode=row.appearance==='dark'?'moon':'sun';
    const image='<span class="ys-img"><img alt="" draggable="false" decoding="async" width="720" height="405" src="'+esc(asset(row.thumb))+'">'+
      (active?'<span class="ys-in">'+icon('check')+'使用中</span>':'')+
      '<span class="ys-mini" data-side="'+row.cardMeta.miniDock+'"><i></i><b></b></span></span>';
    const label='<span class="ys-meta"><span><strong>'+esc(row.shortName)+'</strong><small>'+esc(row.cardMeta.subtitle)+'</small></span>'+icon(mode)+'</span>';
    return '<li data-identity="'+row.id+'">'+button('choose:'+row.id,image+label,'ys-card',active,
      'aria-label="'+esc(row.shortName)+(mode==='moon'?'，暗色':'，浅色')+'" title="'+esc(row.cardMeta.subtitle)+'"')+
      button('fav:'+row.id,icon('heart'),'ys-heart',fav,'aria-label="'+(fav?'取消收藏':'收藏')+esc(row.shortName)+'"')+'</li>';
  }
  function gallery() {
    const list=rows.filter(r=>filter==='all'||r.appearance===filter||filter==='favorites'&&store.prefs.favorites.includes(r.id));
    const filters=[['all','全部'],['dark','暗色'],['light','浅色'],['favorites','收藏']];
    return '<div class="ys-bar"><div class="ys-filters">'+filters.map(([id,name])=>button('filter:'+id,name+(id==='favorites'?' '+store.prefs.favorites.length:''),'',id===filter)).join('')+
      '</div>'+button('random',icon('dice')+'随机','ys-plain',undefined,list.length<=1?'disabled':'')+'</div>'+
      (list.length?'<ul class="ys-cards">'+list.map(card).join('')+'</ul>':
        '<div class="ys-empty">'+icon('heart')+'<strong>还没有收藏</strong><small>点一下画面右上角的爱心，留住喜欢的主题。</small>'+button('filter:all','浏览全部主题','ys-pill')+'</div>')+
      '<div class="ys-foot">选择主题后自动保存'+(store.prefs.mode!=='manual'?'，同时回到手动切换':'')+'</div>';
  }
  function adjust(s) {
    const names={home:'首页背景浓度',thread:'对话背景浓度',glass:'输入框不透明度',blur:'背景模糊',zoom:'画面缩放',x:'水平焦点',y:'垂直焦点'};
    const range=k=>{
      const [min,max]=limits[k];
      return '<label class="ys-range"><span>'+names[k]+'</span><output data-value="'+k+'"></output><input type="range" aria-label="'+names[k]+'" data-range="'+k+'" min="'+min+'" max="'+max+'" step="1" value="'+s.look[k]+'"></label>';
    };
    return '<div class="ys-box ys-tuning">'+
      '<div class="ys-controls">'+['home','thread','glass','blur','zoom','x','y'].map(range).join('')+
      '<label class="ys-select">首页输入框<select data-field="dock">'+[['auto','按构图推荐'],['left','左边'],['right','右边'],['lower-left','左下'],['lower-right','右下']].map(([v,t])=>'<option value="'+v+'" '+(s.look.dock===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label></div></div>';
  }
  function autoPanel(){
    const p=store.prefs;
    const mode=Object.entries(tags).map(([k,v])=>button('mode:'+k,v,'',p.mode===k)).join('');
    const select=(key,id,name,scheme)=>'<label class="ys-select">'+name+'<select data-field="'+key+'">'+opts(id,scheme)+'</select></label>';
    const clock=p.times.map(([time,id],i)=>'<div class="ys-time"><input type="time" required value="'+time+'" data-field="time'+i+'" aria-label="开始时间 '+(i+1)+'"><select aria-label="时段主题 '+(i+1)+'" data-field="slot'+i+'">'+opts(id)+'</select>'+
      button('delete:'+i,icon('close'),'ys-plain',undefined,'aria-label="移除 '+time+'" '+(p.times.length<2?'disabled':''))+'</div>').join('');
    return '<div class="ys-box ys-auto"><div class="ys-modes">'+mode+'</div>'+
      (p.mode==='system'?'<p>按 macOS 当前外观切换。分别挑选一款浅色和暗色主题。</p><div class="ys-controls">'+select('day',p.day,'浅色外观','light')+select('night',p.night,'暗色外观','dark')+'</div>':
        p.mode==='clock'?'<p>按本机时间每天循环。跨过午夜，沿用前一天最后一个时段的主题。</p>'+clock+
          button('add',icon('plus')+'添加时段','ys-plain',undefined,p.times.length>=10?'disabled':''):
          '<p>保持当前主题。你可以随时在画廊切换，也可以让主题跟着系统或时间变化。</p>')+
      '</div>';
  }
  function content(s){
    if(tab==='opening'){
      const p=store.prefs;
      const notice=!s.row?'当前使用 Codex 原版。选用八奈见主题后，开场动画就能随主题播放。':
        p.focus?'专注模式已开启，启动时跳过动画。':
        matchMedia('(prefers-reduced-motion: reduce)').matches?'系统已开启「减少动态效果」，启动时跳过动画。':
        p.opening?'点击画面、按 Esc 或开始输入即可跳过。':'开场已关闭，仍可手动试看。';
      const photo=s.row?
        '<div class="ys-op-still"><img alt="" draggable="false" src="'+esc(asset(s.row.thumb))+'">'+
        button('replay',icon('play')+'播放开场','ys-replay')+'</div>':preview(s);
      return '<div class="ys-layout ys-op-layout"><div class="ys-side">'+photo+
        (s.row?'<div class="ys-op-caption"><strong>'+esc(s.row.shortName)+'</strong><small>'+esc(s.title)+'</small></div>':'')+
        '</div><div class="ys-box">'+switcher('opening','启动时播放','每次打开桌面主窗口时，跟随当前主题播放。')+
        '<div class="ys-op-time"><strong>开场时长　4 秒</strong><small>每次启动只播放一次，切换会话不会重播。</small></div>'+switcher('acting','人物动作','眨眼、歪头、微笑。关闭后保留原来的镜头和光效。')+
        '<small style="margin-top:14px">'+notice+'</small></div></div>';
    }
    if(tab==='gallery')return (expanded||!s.row?preview(s):'')+gallery();
    const below=tab==='adjust'
      ?'<div class="ys-help"><span>本套对话默认 '+defaults(s.id).thread+'% · 放大后可拖动</span>'+button('reset',icon('reset')+'重置本套','ys-plain')+'</div>'+
       '<div class="ys-box">'+switcher('focus','专注模式','隐藏壁纸和开场，保留配色、侧栏和输入框样式。')+'</div>'
      :'<div class="ys-box">'+switcher('greeting','分时问候','在早晨、午休和深夜换一句问候。关闭后使用每套主题的原句。')+'</div>';
    return '<div class="ys-layout"><div class="ys-side">'+preview(s)+below+'</div>'+(tab==='adjust'?adjust(s):autoPanel())+'</div>';
  }
  function updateArtwork() {
    const s=store.view, wall=$('.ys-wall');
    if(!s.row||!wall)return;
    const look=s.look;
    const live=document.querySelector('#yanami-cx-art-stage');
    const k=live?.clientWidth&&wall.clientWidth?live.clientWidth/wall.clientWidth:1;
    const draw=wallpaper(s,scene==='home',{width:wall.clientWidth*k,height:wall.clientHeight*k});
    if(k!==1&&draw.backgroundSize!=='cover'){
      draw.backgroundPosition=draw.backgroundPosition.split(' ').map(v=>parseFloat(v)/k+'px').join(' ');
      draw.backgroundSize=parseFloat(draw.backgroundSize)/k+'px auto';
    }
    Object.assign(wall.style,draw);
    $('.ys-demo').style.setProperty('--ys-glass',(s.focus?100:look.glass)+'%');
    for(const input of root.querySelectorAll('[data-range]')){
      const key=input.dataset.range,v=look[key];
      input.value=v;
      $('output[data-value="'+key+'"]').textContent=v+(key==='blur'?' px':'%');
      input.style.setProperty('--fill',(v-input.min)/(input.max-input.min)*100+'%');
    }
  }
  function render(kind) {
    if(kind==='drag'){updateArtwork();return;}
    if(kind || message)message='';
    const s=store.view;
    if(!s.row && tab==='adjust')tab='gallery';
    const prev=root.contains(document.activeElement)?document.activeElement.dataset:{};
    const target=prev.action?'[data-action="'+prev.action+'"]':prev.field?'[data-field="'+prev.field+'"]':prev.range?'[data-range="'+prev.range+'"]':'';
    const tabs=[['gallery','grid','主题画廊'],['adjust','adjust','画面调节'],['auto','time','自动切换'],['opening','film','开场动画']];
    root.innerHTML='<section class="ys" aria-label="八奈见主题">'+
      '<div class="ys-head"><div><span class="ys-kicker">YANAMI <i></i> STUDIO　 /　 CODEX</span><div class="ys-title"><h2>'+esc(s.row?.shortName||'Codex 原版')+'</h2><span>'+tags[store.prefs.mode]+'</span></div></div>'+
      '<div class="ys-tools">'+(s.row&&tab==='gallery'?button('expand',icon('eye')+(expanded?'收起预览':'预览'),'ys-plain',expanded):'')+
      button('native',icon('reset')+'恢复原版','ys-pill',undefined,s.row?'':'disabled')+'</div></div>'+
      '<div class="ys-nav">'+tabs.map(([k,ic,name])=>button('tab:'+k,icon(ic)+name,'',tab===k,!s.row&&k==='adjust'?'disabled':'' )).join('')+'</div>'+
      '<div class="ys-note" role="status" aria-live="polite"><span>'+esc(store.error||message)+'</span></div>'+
      content(s)+'</section>';
    const demo=$('.ys-demo');
    if(demo){
      style(demo,s.row);
      $('.ys-wall').style.backgroundImage='url('+JSON.stringify(asset(s.row.hero))+')';
    }
    for(const li of root.querySelectorAll('[data-identity]'))style(li.querySelector('.ys-mini'),byId[li.dataset.identity]);
    updateArtwork();
    if(target)$(target)?.focus({preventScroll:true});
  }
  function click(e){
    const action=e.target.closest('button[data-action]')?.dataset.action;
    if(!action)return;
    const [act,id]=action.split(':'),p=store.prefs,s=store.view;
    const times=p.times.map(a=>a.slice());
    if(act==='replay'){opening.play();return;}
    if(act==='expand'){expanded=!expanded;render();return;}
    if(act==='tab'){
      tab=id;scene=id==='adjust'&&document.querySelector('[data-yc-scene="thread"]')?'thread':'home';
      render();return;
    }
    if(act==='scene'){scene=id;render();return;}
    if(act==='filter'){filter=id;render();return;}
    if(act==='choose'||act==='random'){
      const pool=Array.from(root.querySelectorAll('[data-identity]'),n=>n.dataset.identity).filter(v=>v!==s.id);
      const pick=id||pool[Math.floor(Math.random()*pool.length)];
      if(!pick)return;
      store.select(pick);
      announce('已选用「'+byId[pick].shortName+'」'+(p.mode==='manual'?'':'，已切回手动'));
    }else if(act==='native'){tab='gallery';filter='all';store.select(native);}
    else if(act==='fav')store.set({favorites:p.favorites.includes(id)?p.favorites.filter(i=>i!==id):[...p.favorites,id]});
    else if(act==='toggle')store.set({[id]:!p[id]});
    else if(act==='reset'){store.edit(defaults(s.id));announce('已恢复本套默认画面');}
    else if(act==='mode')store.set({mode:id,manual:s.id});
    else if(act==='delete'&&times.length>1){times.splice(+id,1);store.set({times});}
    else if(act==='add'&&times.length<10){
      const slot=Array.from({length:24},(_,i)=>String((8+i)%24).padStart(2,'0')+':00').find(t=>!times.some(a=>a[0]===t));
      store.set({times:[...times,[slot,s.row?.id||'06']]});
    }
  }
  function input(e) {
    const k=e.target.dataset.range;
    if(!k)return;
    if(k==='home'||k==='thread'){
      scene=k;
      const demo=$('.ys-demo');
      if(scene!==demo.dataset.scene){
        const box=document.createElement('div'); box.innerHTML=preview(store.view);
        demo.querySelector('.ys-example').replaceWith(box.querySelector('.ys-example'));
        demo.querySelector('.ys-scene').replaceWith(box.querySelector('.ys-scene'));
        demo.dataset.scene=scene;
      }
    }
    store.edit({[k]:Number(e.target.value)},'drag');
  }
  function change(e){
    if(e.target.dataset.range){void store.flush();return;}
    const key=e.target.dataset.field,v=e.target.value;
    if(!key)return;
    if(key==='dock'){store.edit({dock:v});return;}
    if(key==='day'||key==='night'){store.set({[key]:v});return;}
    const times=store.prefs.times.map(t=>t.slice()),i=Number(key.slice(4));
    if(key.startsWith('time')&&(!v||times.some((t,j)=>i!==j&&t[0]===v))){
      e.target.value=times[i][0];announce('请选择一个不重复的开始时间。');return;
    }
    times[i][key.startsWith('time')?0:1]=v;
    store.set({times});
  }
  function down(e){
    const d=e.target.closest('.ys-large');
    if(!d||e.target.closest('button')||e.button!==0||store.view.focus)return;
    const r=d.getBoundingClientRect(),a=store.view.look;
    const w=Math.max(r.width,r.height*16/9),h=w*9/16;
    drag={id:e.pointerId,px:e.clientX,py:e.clientY,x:a.x,y:a.y,dx:w*a.zoom/100-r.width,dy:h*a.zoom/100-r.height};
    d.setPointerCapture(e.pointerId);e.preventDefault();
  }
  function move(e){
    if(!drag||e.pointerId!==drag.id)return;
    const d=drag;
    store.edit({x:d.dx>1?d.x-(e.clientX-d.px)*100/d.dx:d.x,y:d.dy>1?d.y-(e.clientY-d.py)*100/d.dy:d.y},'drag');
  }
  function up(){if(drag){drag=null;void store.flush()}}
  const events={click,input,change,pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,lostpointercapture:up};
  for(const [k,fn] of Object.entries(events))root.addEventListener(k,fn);
  const off=store.subscribe(render);
  render();
  return ()=>{off();clearTimeout(msgTimeout);for(const [k,fn] of Object.entries(events))root.removeEventListener(k,fn);void store.flush();root.replaceChildren()};
}

const sheetText="[data-yn-studio] { width:100%;min-width:0;container:ys / inline-size; }\n.ys {\n  --ink:var(--yn-ink,var(--ty-text-primary,#192e48));\n  --sub:var(--yn-muted,var(--ty-text-secondary,#596574));\n  --panel:var(--yn-input,var(--ty-background-input,#fff));\n  --tone:var(--yn-accent,var(--ty-theme-primary,#245bc0));\n  --on:var(--yn-onAccent,#fff);--edge:color-mix(in srgb,var(--ink) 15%,transparent);\n  --tint:color-mix(in srgb,var(--tone) 11%,transparent);\n  --soft:color-mix(in srgb,var(--ink) 4%,transparent);\n  font:14px/1.5 -apple-system,BlinkMacSystemFont,\"PingFang SC\",sans-serif;\n  color:var(--ink);padding:2px 0 14px;text-align:left;\n}\n.ys *,.ys *:before,.ys *:after { box-sizing:border-box; }\n.ys button,.ys label,.ys input,.ys select { font:inherit;color:inherit;letter-spacing:normal; }\n.ys button {\n  background:none;border:0;display:inline-flex;gap:6px;align-items:center;justify-content:center;\n  margin:0;padding:0;cursor:pointer;text-align:inherit;white-space:nowrap;transition:background-color .16s,color .16s;\n}\n.ys button:focus-visible,.ys input:focus-visible,.ys select:focus-visible { outline:2px solid var(--tone);outline-offset:2px; }\n.ys button:disabled { opacity:.45;cursor:default; }\n.ys svg { flex-shrink:0;display:inline-block; }\n.ys small { color:var(--sub);font-size:12px;display:block;line-height:1.6; }\n.ys strong { font-weight:600; }\n.ys .ys-head,.ys .ys-bar,.ys .ys-help,.ys .ys-meta,.ys .ys-title,.ys .ys-switch { display:flex;align-items:center;justify-content:space-between;gap:12px; }\n.ys .ys-head { margin:0 0 13px; }\n.ys .ys-title { justify-content:flex-start;gap:10px; }\n.ys .ys-title h2 { font:700 24px/1.4 -apple-system,BlinkMacSystemFont,\"PingFang SC\",sans-serif;letter-spacing:.02em;margin:0;color:inherit; }\n.ys-title span { color:var(--sub);font-size:11px; }\n.ys-kicker { display:flex;align-items:center;gap:6px;font:650 10px/1.5 -apple-system,sans-serif;letter-spacing:.23em;color:var(--tone);margin-bottom:4px; }\n.ys-kicker i { width:13px;height:6px;display:inline-block;border-block:1.6px solid;transform:skewX(-28deg); }\n.ys .ys-pill,.ys .ys-plain { border-radius:9px;min-height:32px;padding:5px 10px;font-size:12px; }\n.ys .ys-pill { border:1px solid var(--edge); }\n.ys .ys-plain { color:var(--sub); }\n.ys .ys-pill:hover:not(:disabled),.ys .ys-plain:hover:not(:disabled) { background:var(--tint);color:var(--tone); }\n.ys-nav { display:flex;gap:26px;border-bottom:1px solid var(--edge);margin-bottom:16px; }\n.ys-nav button { color:var(--sub);padding:5px 0 11px;font-size:13px;position:relative; }\n.ys-nav button[aria-pressed=true],.ys-nav button:hover:not(:disabled) { color:var(--tone); }\n.ys-nav button[aria-pressed=true] { font-weight:650; }\n.ys-nav button[aria-pressed=true]:after { content:\"\";height:2px;background:currentColor;position:absolute;bottom:-1px;inset-inline:0; }\n.ys .ys-note:has(span:empty) { display:none; }\n.ys .ys-note:has(span:not(:empty)) { position:sticky;top:5px;z-index:9;height:0;display:flex;justify-content:center;color:var(--on);font-size:12px; }\n.ys .ys-note:has(span:not(:empty)) span { align-self:flex-start;background:var(--tone);box-shadow:0 2px 15px #0003;border-radius:8px;padding:7px 15px; }\n.ys-demo,.ys-original { border-radius:16px;position:relative;overflow:hidden;isolation:isolate; }\n.ys-demo { background:var(--yn-canvas);color:var(--yn-ink);aspect-ratio:2.72;min-height:194px; }\n.ys-demo:after { content:\"\";border:1px solid #80808036;position:absolute;inset:0;border-radius:inherit;pointer-events:none; }\n.ys-demo.ys-large { aspect-ratio:2.05;touch-action:none;cursor:grab;user-select:none; }\n.ys-large:active {cursor:grabbing;}\n.ys-paper,.ys-wall { position:absolute;inset:0;pointer-events:none; }\n.ys-paper { overflow:hidden; }\n.ys-wall { background-repeat:no-repeat;background-size:cover; }\n.ys-focused { position:absolute;bottom:12px;right:14px;font-size:11px;color:var(--yn-muted); }\n.ys-scene { position:absolute;display:flex;top:14px;z-index:2;gap:2px;background:#101827b8;color:#fff;border:1px solid #ffffff35;border-radius:10px;padding:3px; }\n.ys-demo[data-side=left] .ys-scene { left:16px; }\n.ys-demo[data-side=right] .ys-scene { right:16px; }\n.ys-scene button { font-size:11px;border-radius:7px;padding:4px 12px;line-height:16px; }\n.ys-scene button[aria-pressed=true] { color:#182337;background:#fff;font-weight:650; }\n.ys-example { width:46%;position:absolute;display:grid;gap:12px;bottom:16%;pointer-events:none; }\n.ys-demo[data-side=left] .ys-example { left:5%; }\n.ys-demo[data-side=right] .ys-example { right:5%; }\n.ys-demo[data-low=true] .ys-example { bottom:7%; }\n.ys-hello,.ys-composer,.ys-q,.ys-a {\n  font-size:12px;line-height:1.45;padding:8px 12px;color:var(--yn-ink);background:var(--yn-input);\n  border:var(--yn-border);border-radius:var(--yn-radius);width:fit-content;max-width:100%;\n}\n.ys .ys-hello { font-family:var(--yn-display);font-weight:650;font-size:clamp(14px,2.45cqw,21px);padding:5px 10px; }\n.ys .ys-composer { position:relative;box-shadow:var(--yn-shadow);display:flex;width:100%;gap:6px;align-items:center;justify-content:space-between;font-size:12px;min-height:56px;color:var(--yn-ink);background:color-mix(in srgb,var(--yn-input) var(--ys-glass),transparent); }\n.ys-composer span { color:var(--yn-muted); }\n.ys-composer i { background:var(--yn-accent);color:var(--yn-onAccent);display:grid;place-items:center;width:25px;height:25px;flex:none;border-radius:var(--yn-button-radius); }\n.ys .ys-composer:before,.ys .ys-mini:before {content:\"\";position:absolute;inset:0;border-radius:inherit;background:var(--yn-trim);pointer-events:none; }\n.ys-demo[data-scene=thread] .ys-example { left:16%;width:68%;bottom:8%;gap:7px; }\n.ys .ys-q { background:var(--yn-bubble);justify-self:end;border-radius:var(--yn-bubble-radius); }\n.ys .ys-a { background:transparent;border:0;padding:2px 0 5px; }\n.ys .ys-original { padding:25px 24px;display:flex;align-items:center;gap:16px;background:var(--soft);border:1px solid var(--edge); }\n.ys-original>svg { width:28px;height:28px; }\n.ys-original strong { font-size:17px; }\n.ys .ys-bar,.ys .ys-help { margin:16px 0 12px;flex-wrap:wrap;gap:5px; }\n.ys .ys-help { font-size:12px;color:var(--sub); }\n.ys-filters { display:flex;gap:4px; }\n.ys-filters button { border-radius:8px;color:var(--sub);font-size:12px;font-weight:550;padding:6px 12px; }\n.ys-filters button:hover { background:var(--soft); }\n.ys-filters button[aria-pressed=true] { color:var(--on);background:var(--tone); }\n.ys .ys-cards { display:grid;list-style:none;grid-template-columns:repeat(2,minmax(0,1fr));padding:0;margin:0;gap:16px; }\n.ys .ys-cards>li { position:relative;margin:0;min-width:0;padding:0; }\n.ys .ys-card { width:100%;display:block;background:var(--soft);border:1px solid var(--edge);border-radius:13px;text-align:start;overflow:hidden; }\n.ys .ys-card[aria-pressed=true] { border-color:var(--tone);box-shadow:0 0 0 1px var(--tone);background:var(--tint); }\n.ys .ys-img { aspect-ratio:16/9;display:block;position:relative;overflow:hidden; }\n.ys-img img { width:100%;height:100%;position:absolute;inset:0;object-fit:cover;transition:transform .45s; }\n.ys .ys-meta { font-size:14px;padding:11px 14px; }\n.ys-meta svg { color:var(--sub); }\n.ys .ys-in,.ys .ys-heart { display:flex;align-items:center;justify-content:center;position:absolute;top:10px; }\n.ys .ys-in { gap:3px;left:10px;background:var(--tone);color:var(--on);font-weight:650;font-size:11px;border-radius:8px;padding:4px 8px;box-shadow:0 1px 5px #0003; }\n.ys-in svg { width:13px;height:13px; }\n.ys .ys-heart { width:30px;height:30px;right:10px;background:#141d2db0;color:white;border:1px solid #ffffff45;border-radius:50%; }\n.ys .ys-heart:hover { background:#131c2d; }\n.ys .ys-heart[aria-pressed=true] { background:#fff;color:#cc435a; }\n.ys .ys-heart[aria-pressed=true] svg { fill:currentColor; }\n.ys .ys-mini { display:flex;justify-content:space-between;align-items:center;width:47%;height:clamp(26px,4.5cqw,36px);padding:0 9px;bottom:8%;position:absolute;border:var(--yn-border);border-radius:var(--yn-radius);box-shadow:var(--yn-shadow);background:var(--yn-input); }\n.ys-mini[data-side=left] { left:5%; }\n.ys-mini[data-side=right] { right:5%; }\n.ys-mini i { width:57%;height:3px;background:var(--yn-muted);opacity:.74; }\n.ys-mini b { width:12px;height:12px;background:var(--yn-accent);border-radius:var(--yn-button-radius); }\n.ys-empty,.ys-foot { text-align:center;font-size:12px;color:var(--sub);padding:20px 0 6px; }\n.ys-empty { display:grid;gap:9px;justify-items:center;padding:25px; }\n.ys .ys-box { padding:18px;border-radius:14px;background:var(--soft);border:1px solid var(--edge); }\n.ys .ys-box+.ys-box { margin-top:12px; }\n.ys .ys-switch { width:100%;white-space:normal;text-align:start;font-size:14px; }\n.ys-switch i { border-radius:22px;min-width:36px;padding:3px;background:color-mix(in srgb,var(--sub) 50%,transparent); }\n.ys-switch i:after { content:\"\";display:block;width:16px;height:16px;border-radius:50%;background:white; }\n.ys-switch[aria-pressed=true] i { background:var(--tone); }\n.ys-switch[aria-pressed=true] i:after { transform:translateX(14px);background:var(--on); }\n.ys-controls { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px 32px; }\n.ys-switch+.ys-controls { margin-top:15px;padding-top:15px;border-top:1px solid var(--edge); }\n.ys .ys-range { display:grid;grid-template-columns:1fr auto;align-items:center;font-size:13px;gap:3px; }\n.ys-range output { color:var(--tone);font-size:12px;font-variant-numeric:tabular-nums; }\n.ys-range input[type=range] { grid-column:1/-1;width:100%;cursor:pointer;appearance:none;margin:0;height:20px;padding:0;border:0;background:transparent; }\n.ys-range input::-webkit-slider-runnable-track { height:4px;border-radius:8px;background:linear-gradient(90deg,var(--tone) var(--fill),var(--edge) var(--fill)); }\n.ys-range input::-webkit-slider-thumb { appearance:none;width:14px;height:14px;margin-top:-5px;border:2px solid var(--panel);border-radius:50%;background:var(--tone);box-shadow:0 0 0 1px var(--edge); }\n.ys .ys-select { display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px; }\n.ys select,.ys input[type=time] { font-size:13px;background:var(--panel);border:1px solid var(--edge);border-radius:8px;padding:7px 10px;cursor:pointer;max-width:100%;min-width:0; }\n.ys .ys-auto { margin-top:16px; }\n.ys-modes { display:flex;padding:3px;gap:3px;border-radius:10px;background:var(--soft); }\n.ys-modes button { flex:1;padding:7px;font-size:13px; }\n.ys-modes button[aria-pressed=true] { border-radius:8px;background:var(--panel);box-shadow:0 1px 5px #0001;color:var(--tone);font-weight:600; }\n.ys-auto p { font-size:13px;color:var(--sub);margin:14px 0; }\n.ys-time { display:grid;grid-template-columns:115px 1fr 34px;gap:12px;padding:6px 0; }\n@media(hover:hover) and (prefers-reduced-motion:no-preference) {\n  .ys-card:hover img { transform:scale(1.035); }\n  .ys .ys-card:hover { border-color:var(--tone); }\n}\n@container ys (max-width:620px) {\n  .ys-demo { aspect-ratio:2; }\n  .ys-example { width:48%;gap:6px;bottom:12%; }\n  .ys .ys-composer { padding:7px;min-height:42px;font-size:11px; }\n  .ys .ys-cards { gap:12px; }\n  .ys-controls { gap:12px 20px; }\n}\n@container ys (width < 560px) {\n  .ys .ys-cards,.ys-controls { grid-template-columns:minmax(0,1fr); }\n  .ys-nav { gap:18px; }\n  .ys-filters button { padding:5px 8px; }\n  .ys .ys-bar .ys-plain { padding:4px 6px; }\n  .ys .ys-title h2 { font-size:20px; }\n  .ys .ys-title { gap:6px; }\n  .ys .ys-meta { padding:10px 13px; }\n  .ys-demo,.ys-demo.ys-large { aspect-ratio:1.65;min-height:210px; }\n  .ys-time { grid-template-columns:100px 1fr 28px;gap:6px; }\n  .ys .ys-box { padding:12px; }\n  .ys-example { gap:8px;bottom:8%;width:58%; }\n  .ys-scene { top:10px; }\n  .ys .ys-hello { font-size:13px; }\n  .ys-demo[data-scene=thread] .ys-example { left:5%;width:90%;gap:5px; }\n}\n@container ys (width < 405px) {\n  .ys-nav { justify-content:space-between;gap:3px; }\n  .ys-nav button { font-size:12px;gap:4px; }\n  .ys-nav button svg,.ys .ys-plain svg,.ys .ys-title span { display:none; }\n  .ys .ys-box { padding:10px; }\n  .ys .ys-plain { padding:4px 2px; }\n  .ys-filters {gap:0;}\n  .ys-filters button {padding:5px 6px;}\n  .ys .ys-title h2 {font-size:18px;}\n  .ys-time { grid-template-columns:90px 1fr 24px;gap:4px; }\n  .ys input[type=time],.ys select {padding:6px 4px;}\n  .ys-modes button { font-size:12px;padding:6px 4px; }\n}\n.ys .ys-demo { width:100%;min-width:0;max-width:100%; }\n.ys-tools { display:flex;align-items:center;gap:6px; }\n.ys .ys-tools .ys-plain[aria-pressed=true] { background:var(--tint);color:var(--tone); }\n.ys-meta small { margin-top:3px;font-size:11px;letter-spacing:.03em; }\n.ys-side>.ys-demo+.ys-box,.ys-side>.ys-original+.ys-box { margin-top:14px; }\n.ys-side>.ys-demo { aspect-ratio:1.66; }\n.ys-side .ys-example { width:48%;bottom:10%;gap:7px; }\n.ys-side .ys-hello { font-size:14px; }\n.ys-side .ys-composer { min-height:43px;font-size:11px;padding:7px 9px; }\n.ys-side .ys-demo[data-scene=thread] .ys-example { width:84%;left:8%; }\n.ys .ys-help { margin:9px 0; }\n.ys-layout .ys-box { padding:15px; }\n.ys-layout .ys-controls { grid-template-columns:1fr;gap:8px; }\n.ys-layout .ys-auto p { margin:12px 0; }\n.ys-layout .ys-time { grid-template-columns:96px minmax(0,1fr) 22px;gap:6px; }\n.ys-layout .ys-time button { padding-inline:3px; }\n.ys-layout .ys-time input,.ys-layout .ys-time select { padding-inline:5px; }\n@container ys (min-width:700px) {\n  .ys-layout { display:grid;grid-template-columns:minmax(0,1fr) minmax(295px,39%);align-items:start;gap:20px; }\n  .ys-layout .ys-side { min-width:0;position:sticky;top:0; }\n  .ys .ys-layout .ys-auto { margin-top:0; }\n}\n@container ys (width < 700px) {\n  .ys-layout .ys-tuning { margin-top:12px; }\n  .ys-layout .ys-tuning .ys-controls { grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 18px; }\n  .ys-layout .ys-tuning .ys-select { flex-wrap:wrap; }\n}\n@container ys (width < 445px) {\n  .ys-layout .ys-tuning .ys-controls { grid-template-columns:1fr; }\n  .ys .ys-head { flex-wrap:wrap;gap:5px; }\n  .ys .ys-tools .ys-pill { padding:4px 6px; }\n  .ys .ys-tools .ys-pill svg { display:none; }\n}\n.ys .ys-op-still { position:relative;isolation:isolate;overflow:hidden;border-radius:14px;aspect-ratio:16/9;background:var(--soft); }\n.ys .ys-op-still img { display:block;width:100%;height:100%;object-fit:cover; }\n.ys .ys-replay { position:absolute;bottom:14px;left:16px;border-radius:24px;color:white;background:#101827dc;border:1px solid #ffffff54;box-shadow:0 3px 12px #0002;padding:8px 16px;font-size:13px; }\n.ys .ys-replay:hover { background:#0c1527; }\n.ys .ys-replay svg { fill:currentColor;width:14px; }\n.ys .ys-op-caption { display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:12px 0; }\n.ys .ys-op-time { margin:16px 0;padding:16px 0;border-block:1px solid var(--edge); }\n.ys .ys-op-time .ys-modes { margin-top:8px; }\n@container ys (width < 560px) {\n  .ys .ys-nav { gap:8px;justify-content:space-between; }\n  .ys .ys-nav button { font-size:12px; }\n  .ys .ys-nav button svg { display:none; }\n}\n@container ys (width < 340px) { .ys .ys-nav {display:grid;grid-template-columns:1fr 1fr;} }\n\n@container ys (min-width:750px) { .ys .ys-cards {grid-template-columns:repeat(3,minmax(0,1fr))} }\n.ys .ys-card .ys-meta{padding:10px 12px}\n.ys .ys-card .ys-meta small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.ys .ys-card .ys-meta span {min-width:0}\n.ys .ys-card .ys-meta strong {font-size:14px}\n\n/* A short title sequence in the desktop content window. */\n.yn-opening {\n  position:fixed!important;inset:0!important;margin:0!important;padding:0!important;\n  border:none!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;\n  overflow:hidden!important;isolation:isolate;z-index:2147483600;pointer-events:auto;cursor:pointer;\n  user-select:none;-webkit-app-region:no-drag;touch-action:none;\n  background:var(--yo-base);color:var(--yo-text);direction:ltr;\n  animation:yo-finish var(--yo-run) ease both;\n}\n.yn-opening::backdrop{background:transparent;pointer-events:none}\n.yn-opening * { pointer-events:none;box-sizing:border-box; }\n.yn-opening .yo-stage,.yn-opening .yo-frame,.yn-opening .yo-shade,.yn-opening .yo-air { position:absolute;inset:0;overflow:hidden; }\n.yn-opening .yo-stage { background:var(--yo-base); }\n.yn-opening .yo-frame { container-type:size; }\n.yn-opening[data-center=true] .yo-frame { left:21%;mask-image:linear-gradient(90deg,transparent,#000 32%); }\n.yn-opening .yo-camera {\n  position:absolute;width:max(100cqw,177.77778cqh);height:max(100cqh,56.25cqw);\n  left:var(--yo-x);top:var(--yo-y);translate:calc(-1 * var(--yo-x)) calc(-1 * var(--yo-y));\n  transform-origin:var(--yo-x) var(--yo-y);\n  animation:yo-camera var(--yo-run) cubic-bezier(.22,.62,.23,1) both;\n}\n.yn-opening img.yo-art { display:block;position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none;object-fit:cover; }\n.yn-opening .yo-shade {\n  --direction:90deg;\n  background:linear-gradient(var(--direction),color-mix(in srgb,var(--yo-base) 91%,transparent),color-mix(in srgb,var(--yo-base) 76%,transparent) 24%,transparent 59%);\n}\n.yn-opening[data-copy=right] .yo-shade { --direction:270deg; }\n.yn-opening .yo-spark { position:absolute;left:var(--yo-glintX);top:var(--yo-glintY);width:8%;aspect-ratio:1;translate:-50% -50%;\n  animation:yo-flash var(--yo-run) linear both; }\n.yn-opening .yo-ray { position:absolute;inset:0;display:block;background:white;clip-path:polygon(50% 0,54% 43%,100% 50%,54% 55%,50% 100%,46% 55%,0 50%,46% 43%); }\n.yn-opening .yo-ray+.yo-ray { transform:rotate(45deg) scale(.45); }\n.yn-opening .yo-copy {\n  position:absolute;left:8.5%;top:50%;transform:translateY(-49%);text-align:left;\n  width:max-content;max-width:43vw;text-shadow:0 1px 16px var(--yo-base);\n}\n.yn-opening[data-copy=right] .yo-copy{left:auto;right:7.8%}\n.yn-opening .yo-byline { display:flex;align-items:center;gap:1.2vw;font:650 clamp(11px,1.12vw,22px)/1.3 -apple-system,BlinkMacSystemFont,sans-serif;\n  letter-spacing:.34em;color:var(--yo-accent);white-space:pre; }\n.yn-opening .yo-roman { animation:yo-roman var(--yo-run) ease both; }\n.yn-opening .yo-pins { display:grid;gap:.29em;width:2.26em;transform:rotate(-14deg); }\n.yn-opening .yo-pin { display:block;height:.24em;background:var(--yo-accent);border-radius:.3em;animation:yo-pin var(--yo-run) ease both; }\n.yn-opening .yo-pin+.yo-pin { width:87%;background:var(--yo-second);animation-delay:calc(var(--yo-run)*.032); }\n.yn-opening .yo-name { font:700 min(6.1vw,12vh)/1.18 \"Songti SC\",\"Hiragino Mincho ProN\",\"STSong\",serif;letter-spacing:.075em;\n  margin:.27em 0 .04em -.02em;white-space:nowrap;color:var(--yo-text); }\n.yn-opening .yo-letter { display:inline-block;animation:yo-ink var(--yo-run) cubic-bezier(.22,.79,.22,1) calc(var(--nth)*var(--yo-run)*.032) both; }\n.yn-opening .yo-flourish { width:min(32.5vw,64vh);color:var(--yo-accent); }\n.yn-opening .yo-flourish svg { display:block;width:100%;height:auto;overflow:visible; }\n\n.yn-opening .yo-greeting { margin-top:.65em;letter-spacing:.09em;font:500 clamp(15px,1.62vw,36px)/1.6 \"PingFang SC\",sans-serif;\n  color:var(--yo-text);animation:yo-greet var(--yo-run) ease both;text-wrap:balance; }\n.yn-opening .yo-skip { position:absolute;bottom:4%;left:8.5%;font:500 clamp(11px,1vw,14px)/1.5 -apple-system,\"PingFang SC\",sans-serif;letter-spacing:.1em;opacity:.7;text-shadow:0 1px 10px var(--yo-base); }\n.yn-opening[data-copy=right] .yo-skip { left:auto;right:7.8%; }\n.yn-opening .yo-bit { position:absolute;display:block;left:var(--px);top:var(--py);width:var(--sz);aspect-ratio:1;border-radius:50%;\n  background:var(--yo-shine);box-shadow:0 0 12px 2px var(--yo-shine);opacity:0;\n  animation:yo-drift calc(var(--yo-run)*.68) ease-in-out calc(var(--yo-run)*var(--wait)) both; }\n.yn-opening .yo-bit:nth-child(even){width:calc(var(--sz)*.53);background:#fff;}\n.yn-opening[data-scene=rain] .yo-bit { width:1px;height:6vh;background:linear-gradient(transparent,#deefff);border-radius:0;box-shadow:none;animation-name:yo-rain; }\n.yn-opening[data-scene=glass] .yo-bit,.yn-opening[data-scene=sea] .yo-bit { width:calc(var(--sz)*2.6);border:1px solid #ffffffcd;background:radial-gradient(circle at 25% 25%,#fff 0 4%,transparent 12% 68%,#ffffff9c);box-shadow:0 0 6px #bcecff8a; }\n.yn-opening[data-scene=maple] .yo-bit { width:calc(var(--sz)*3);clip-path:polygon(51% 0,61% 35%,90% 21%,80% 52%,100% 52%,59% 76%,46% 100%,49% 77%,0 59%,26% 53%,7% 20%,41% 37%);background:#bd4021;animation-name:yo-fall; }\n.yn-opening[data-scene=vinyl] .yo-bit:not(:empty) {color:#ffe3d2;font:500 3.5vh/1 Georgia;background:none;box-shadow:none;}\n.yn-opening[data-scene=primary] .yo-bit { border-radius:0;box-shadow:none;width:2.4vmin;background:#b52e19; }\n.yn-opening[data-scene=primary] .yo-bit:nth-child(even){background:#f6c52a;border-radius:50%;}\n.yn-opening[data-scene=primary] .yo-bit:nth-child(3n){background:#204f9f;clip-path:polygon(50% 0,100% 100%,0 100%);}\n.yn-opening[data-scene=paper] .yo-bit,.yn-opening[data-scene=night] .yo-bit {width:calc(var(--sz)*1.9);background:var(--yo-shine);clip-path:polygon(50% 0,65% 36%,100% 50%,65% 61%,50% 100%,37% 63%,0 50%,37% 36%)}\n/* Keep the full-window layers on the compositor. Curtains open independently,\n   while the paired translations crop the final frame without a moving mask. */\n.yn-opening .yo-pane {position:absolute;inset:0;overflow:hidden;contain:paint}\n.yn-opening .yo-camera {will-change:transform;backface-visibility:hidden}\n.yn-opening .yo-stage {isolation:isolate}\n.yn-opening .yo-covers {position:absolute;inset:0;overflow:hidden;display:flex}\n.yn-opening .yo-covers>div {\n  position:absolute;top:0;bottom:0;width:50.2%;background-color:var(--yo-base);\n  background-image:radial-gradient(ellipse 77% 68% at var(--edge) 48%,color-mix(in srgb,var(--yo-accent) 14%,transparent),transparent),\n    linear-gradient(115deg,transparent,color-mix(in srgb,var(--yo-second) 3%,transparent) 62%,transparent);\n  animation:yo-curtain var(--yo-run) linear both;\n}\n.yn-opening .yo-west {--edge:100%;--out:-101%;left:0}\n.yn-opening .yo-east {--edge:0%;--out:101%;right:0}\n.yn-opening .yo-covers>div:after {content:\"\";position:absolute;top:0;bottom:0;left:var(--edge);width:3px;background:var(--yo-accent);\n  transform:translateX(-50%);box-shadow:0 0 24px var(--yo-accent);animation:yo-filigree var(--yo-run) linear both;}\n.yn-opening .yo-seal {position:absolute;width:clamp(122px,24vmin,275px);aspect-ratio:1;left:50%;top:47%;translate:-50% -50%;\n  animation:yo-seal var(--yo-run) linear both;color:var(--yo-accent)}\n.yn-opening .yo-dial {position:absolute;inset:0}\n.yn-opening .yo-orbit {position:absolute;inset:0;animation:yo-spin var(--yo-run) linear both}\n.yn-opening .yo-emblem {position:absolute;inset:21%;animation:yo-breathe var(--yo-run) ease-out both}\n.yn-opening .yo-star {fill:currentColor}\n.yn-opening .yo-seal svg,.yn-opening .yo-sign svg {display:block;width:100%;height:100%;overflow:visible}\n.yn-opening .yo-sceneTitle {position:absolute;top:110%;width:220%;left:-60%;text-align:center;font:600 clamp(16px,2.25vmin,29px)/1.4 \"Songti SC\",\"Hiragino Mincho ProN\",serif;color:var(--yo-text);letter-spacing:.45em;padding-left:.45em;\n  animation:yo-caption var(--yo-run) ease both}\n.yn-opening .yo-line {position:absolute;top:50%;width:min(102%,18vw);height:1px;\n  background:linear-gradient(90deg,transparent,currentColor);animation:yo-line var(--yo-run) ease both;transform-origin:right center}\n.yn-opening .yo-line:after{content:\"\";width:7px;height:7px;background:currentColor;position:absolute;right:0;top:-3px;transform:rotate(45deg)}\n.yn-opening .yo-line.a {right:106%}\n.yn-opening .yo-line.b {left:106%;rotate:180deg}\n.yn-opening .yo-flourish {position:relative}\n.yn-opening .yo-stroke {overflow:hidden;position:relative;width:87%;animation:yo-write var(--yo-run) ease both;}\n.yn-opening .yo-stroke>svg {animation:yo-draw var(--yo-run) ease both;}\n.yn-opening .yo-stroke>svg path {stroke-dasharray:none;stroke-dashoffset:0;animation:none}\n.yn-opening .yo-sign {position:absolute;right:1%;top:50%;width:12%;aspect-ratio:1;translate:0 -50%;animation:yo-stamp var(--yo-run) ease both}\n.yn-opening .yo-sign svg {stroke-width:4}\n.yn-opening .yo-radiance {position:absolute;left:var(--yo-glintX);top:var(--yo-glintY);width:6.8%;aspect-ratio:1;translate:-50% -50%}\n.yn-opening .yo-wave,.yn-opening .yo-halo {position:absolute;inset:0;border:1px solid var(--yo-shine);border-radius:50%;animation:yo-echo var(--yo-run) ease-out both}\n.yn-opening .yo-wave+.yo-wave {animation-delay:calc(var(--yo-run)*.043)}\n.yn-opening .yo-halo {inset:auto;aspect-ratio:1;width:10.6%;left:33.8%;top:42.4%;\n  border:2px solid #f4cf82;border-top-color:transparent;border-right-color:#ffffffa1;box-shadow:0 0 10px #f4c47555;\n  animation:yo-lensring var(--yo-run) ease both}\n.yn-opening .yo-reflection {position:absolute;width:10.6%;aspect-ratio:1;left:33.8%;top:42.4%;border-radius:50%;overflow:hidden}\n.yn-opening .yo-sheen {position:absolute;inset:-20%;background:linear-gradient(116deg,transparent 34%,#fff1 36%,#fff8 40%,transparent 44%,#fff3 47%,#ffffcf80 49%,transparent 56%);animation:yo-lens var(--yo-run) ease-in-out both}\n.yn-opening .yo-glow {position:absolute;translate:-50% -50%;width:20%;aspect-ratio:1;background:radial-gradient(closest-side,#fffbc4c2,#ffc56655 26%,transparent 92%);animation:yo-glow var(--yo-run) ease both}\n.yn-opening .yo-glow .yo-ray {inset:34%}\n.yn-opening[data-scene=night] .yo-glow,.yn-opening[data-scene=lens] .yo-glow,.yn-opening[data-scene=lantern] .yo-glow {width:34%}\n.yn-opening[data-scene=paper] .yo-glow,.yn-opening[data-scene=sea] .yo-glow,.yn-opening[data-scene=glass] .yo-glow {background:radial-gradient(closest-side,#fff9,#fffeea55 36%,transparent 90%)}\n.yn-opening .yo-camera .yo-spark {filter:none;background:radial-gradient(closest-side,#fff,#ffe8ac66 24%,transparent 85%)}\n.yn-opening .yo-skip {animation:yo-skip var(--yo-run) ease both}\n.yn-opening .yo-copy,.yn-opening .yo-shade,.yn-opening .yo-air {animation:yo-clear var(--yo-run) ease both}\n.yn-opening.yo-docking {background:transparent}\n.yn-opening.yo-docking .yo-pane {animation:yo-inset var(--yo-run) linear both}\n.yn-opening.yo-docking .yo-stage {animation:yo-counter var(--yo-run) linear both}\n@keyframes yo-finish {0%,91%{opacity:1}100%{opacity:0}}\n@keyframes yo-skip {0%,3%{opacity:0}13%,78%{opacity:.68}90%,100%{opacity:0}}\n@keyframes yo-curtain {\n  0%,14%{transform:translate3d(0,0,0);animation-timing-function:cubic-bezier(.63,0,.23,1)}\n  33%,100%{transform:translate3d(var(--out),0,0)}\n}\n@keyframes yo-seal {\n  0%{transform:scale(.82);opacity:.42;animation-timing-function:cubic-bezier(.15,.71,.2,1)}\n  11%{transform:scale(1);opacity:1}\n  15%{transform:scale(1.03);opacity:1;animation-timing-function:ease-in}\n  23%,100%{transform:scale(1.48);opacity:0}\n}\n@keyframes yo-spin{0%{transform:rotate(-110deg)}21%,100%{transform:rotate(48deg)}}\n@keyframes yo-breathe{0%{transform:translateY(6%) rotate(-14deg) scale(.76)}10%{transform:translateY(-2%) rotate(5deg) scale(1.06)}15%,100%{transform:none}}\n@keyframes yo-filigree{0%,14%{opacity:0}19%,24%{opacity:.98}33%,100%{opacity:0}}\n@keyframes yo-line{0%{transform:scaleX(.08);opacity:0}10%,16%{transform:scaleX(1);opacity:.8}21%,100%{transform:scaleX(.35);opacity:0}}\n@keyframes yo-caption{0%,1%{opacity:0;transform:translateY(.6em)}8%,16%{opacity:1;transform:none}20%,100%{opacity:0}}\n@keyframes yo-camera {\n  0%,14%{transform:translate3d(0,0,0) scale(1.24);animation-timing-function:cubic-bezier(.18,.6,.32,.95)}\n  69%{transform:translate3d(0,0,0) scale(1.016);animation-timing-function:cubic-bezier(.42,0,.23,1)}\n  96%,100%{transform:translate3d(var(--yo-dx,0),var(--yo-dy,0),0) scale(var(--yo-end,1))}\n}\n@keyframes yo-inset {\n  0%,69%{transform:translate3d(0,0,0);animation-timing-function:cubic-bezier(.42,0,.23,1)}\n  96%,100%{transform:translate3d(var(--yo-rail),var(--yo-top),0)}\n}\n@keyframes yo-counter {\n  0%,69%{transform:translate3d(0,0,0);animation-timing-function:cubic-bezier(.42,0,.23,1)}\n  96%,100%{transform:translate3d(calc(-1 * var(--yo-rail)),calc(-1 * var(--yo-top)),0)}\n}\n@keyframes yo-clear {0%,71%{opacity:1}85%,100%{opacity:0}}\n@keyframes yo-roman {0%,25%{opacity:0;transform:translateX(-1em)}39%,100%{opacity:1;transform:none}}\n@keyframes yo-pin {0%,24%{opacity:0;transform:translateX(-2.4em) scaleX(.2)}34%,100%{opacity:1;transform:none}}\n@keyframes yo-ink {0%,26%{opacity:0;transform:translateY(.35em) rotate(2deg)}38%,100%{opacity:1;transform:none}}\n@keyframes yo-write {0%,36%{transform:translateX(-101%)}54%,100%{transform:none}}\n@keyframes yo-draw {0%,36%{transform:translateX(101%)}54%,100%{transform:none}}\n@keyframes yo-stamp {0%,48%{opacity:0;transform:scale(1.76) rotate(-20deg)}55%{opacity:1;transform:scale(.89) rotate(6deg)}59%,100%{opacity:1;transform:none}}\n@keyframes yo-greet {0%,42%{opacity:0;transform:translateY(.8em)}53%,100%{opacity:1;transform:none}}\n@keyframes yo-lens {0%,24%{transform:translate3d(-96%,0,0)}43%,100%{transform:translate3d(96%,0,0)}}\n@keyframes yo-lensring {0%,20%{opacity:0;transform:rotate(-124deg) scale(.87)}34%{opacity:.86;transform:rotate(32deg) scale(1.07)}49%,100%{opacity:0;transform:rotate(150deg) scale(1.23)}}\n@keyframes yo-echo {0%,31%{opacity:0;transform:scale(.06)}36%{opacity:.68}50%,100%{opacity:0;transform:scale(1.4)}}\n@keyframes yo-glow {0%,22%{opacity:0;transform:scale(.5)}33%{opacity:.48;transform:scale(.93)}46%{opacity:.18;transform:scale(.8)}62%{opacity:.78;transform:scale(1.14)}78%,100%{opacity:0;transform:scale(.84)}}\n@keyframes yo-flash {0%,27%{opacity:0;transform:scale(.04) rotate(-20deg)}35%{opacity:1;transform:scale(.93) rotate(12deg)}43%{opacity:.48;transform:scale(.42) rotate(26deg)}50%,100%{opacity:0;transform:scale(.05) rotate(54deg)}}\n@keyframes yo-drift {0%{opacity:0;transform:scale(.45) translateY(7vh)}38%{opacity:.82}100%{opacity:0;transform:translate(var(--wind),-13vh) scale(1.15) rotate(42deg)}}\n@keyframes yo-fall {0%{opacity:0;transform:translateY(-18vh) rotate(-46deg)}38%{opacity:.8}100%{opacity:0;transform:translate(7vw,28vh) rotate(189deg)}}\n@keyframes yo-rain {0%{opacity:0;transform:translate(6vh,-25vh) rotate(14deg)}25%,70%{opacity:.55}100%{opacity:0;transform:translate(-12vh,48vh) rotate(14deg)}}\n@media(max-aspect-ratio:6/5) {\n  .yn-opening .yo-frame,.yn-opening[data-center=true] .yo-frame{inset:0 0 17%;mask-image:none}\n  .yn-opening .yo-shade{background:linear-gradient(0deg,var(--yo-base) 17%,color-mix(in srgb,var(--yo-base) 82%,transparent) 26%,transparent 58%);}\n  .yn-opening .yo-copy,.yn-opening[data-copy=right] .yo-copy {left:7%;right:auto;top:auto;bottom:8.5%;transform:none;max-width:88%}\n  .yn-opening .yo-name{font-size:min(9vw,8.4vh);}\n  .yn-opening .yo-flourish{width:min(48vw,45vh)}\n  .yn-opening .yo-greeting{font-size:clamp(14px,2.8vw,24px)}\n  .yn-opening .yo-skip,.yn-opening[data-copy=right] .yo-skip{left:auto;bottom:3%;right:5%;}\n}\n@media(prefers-reduced-motion:reduce){\n  .yn-opening *{animation:none!important}\n  .yn-opening :is(.yo-covers,.yo-seal,.yo-spark,.yo-reflection,.yo-air,.yo-radiance,.yo-halo,.yo-glow){display:none}\n}\n\n/* On a split desktop the chime on the far edge is cropped.\n   Catch the light on the flower ornament instead. */\n@media(max-aspect-ratio:3/2) {\n  .yn-opening[data-scene=glass] :is(.yo-spark,.yo-radiance) { left:79.9%;top:34.5%; }\n}\n\n.yn-opening .ya-rig,.yn-opening .ya-head {position:absolute;inset:0;pointer-events:none;}\n.yn-opening .ya-rig {animation:ya-cut var(--yo-run) linear both;}\n.yn-opening .ya-head {animation:ya-neck var(--yo-run) ease-in-out both;will-change:transform;}\n.yn-opening .ya-slot {overflow:hidden;contain:strict;}\n.yn-opening .ya-rig canvas {display:block;margin:0;padding:0;max-width:none;max-height:none;}\n.yn-opening .ya-slot canvas {position:absolute;left:0;top:0;width:100%;will-change:transform;}\n.yn-opening .ya-blink {animation:ya-blink var(--yo-run) steps(8,end) both;}\n.yn-opening .ya-jaw {animation:ya-jaw var(--yo-run) steps(12,end) both;}\n.yn-opening .ya-cheek {border-radius:50%;background:radial-gradient(ellipse,#f0585a81 0%,#f771794c 36%,transparent 72%);animation:ya-blush var(--yo-run) ease both;}\n@keyframes ya-cut {0%,73%{opacity:1}79%,100%{opacity:0}}\n@keyframes ya-neck {\n  0%,23% {transform:translate3d(0,0,0) rotate(0)}\n  34% {transform:translate3d(0,var(--ya-lift),0) rotate(var(--ya-lean))}\n  43% {transform:translate3d(0,var(--ya-sink),0) rotate(0)}\n  57% {transform:translate3d(var(--ya-shift),var(--ya-lift),0) rotate(var(--ya-tilt))}\n  66% {transform:translate3d(var(--ya-shift),0,0) rotate(var(--ya-rest))}\n  78%,100% {transform:translate3d(0,0,0) rotate(0)}\n}\n@keyframes ya-blink {\n  0%,38.5%{transform:translateY(0)}\n  40.5%,42.2%{transform:translateY(var(--ya-last))}\n  45.4%,56%{transform:translateY(0)}\n  59%,63.5%{transform:translateY(var(--ya-last))}\n  67.8%,100%{transform:translateY(0)}\n}\n@keyframes ya-jaw {\n  0%,42%{transform:translateY(0)}\n  55%,100%{transform:translateY(var(--ya-last))}\n}\n@keyframes ya-blush {0%,40%{opacity:0}57%{opacity:.72}72%,100%{opacity:0}}\n@media(prefers-reduced-motion:reduce){.yn-opening .ya-rig{display:none}}\n\n/* Keep Codex's layout and event targets. Only the live conversation surface\n   receives art, with semantic colours scoped to that surface and its rail. */\n/* A secondary control normally inherits an already resolved colour from\n   the native palette. Rebind both surface and foreground at each boundary,\n   including popovers rendered outside <main>. Do not mutate system settings. */\nhtml[data-yn-cx-active] :is(\n [data-yc-host], [data-yc-editor], [data-composer-surface-variant], [data-composer-footer-responsive],\n [data-thread-summary-card-host], [data-summary-panel-variant], [data-pip-obstacle=\"thread-summary-panel-popover\"],\n [data-app-shell-left-panel-appearance], aside.app-shell-left-panel, #app-shell-sidebar, [data-app-navigation-rail],\n [data-app-shell-titlebar], [data-app-shell-main-titlebar], [data-app-shell-header-toolbar], [data-app-shell-tab-strip-controller],\n [data-user-message-bubble], [role=menu]:has(#yanami-cx-menu), #yanami-cx-gallery-backdrop\n) {\n color-scheme:var(--yn-scheme)!important;\n color:var(--yn-ink);\n --yc-edge:color-mix(in srgb,var(--yn-line) 54%,var(--yn-canvas));\n --yc-hover:color-mix(in srgb,var(--yn-ink) 10%,transparent);\n --yc-link:color-mix(in srgb,var(--yn-accent) 80%,var(--yn-ink));\n --yc-weak:color-mix(in srgb,var(--yn-muted) 78%,var(--yn-ink));\n --codex-base-accent:var(--yn-accent)!important;\n --codex-base-ink:var(--yn-ink)!important;\n --codex-base-surface:var(--yn-canvas)!important;\n --app-color-background-surface:var(--yn-canvas)!important;\n --app-color-background-surface-under:var(--yn-sidebar)!important;\n --app-color-background-card:var(--yn-input)!important;\n --app-color-background-editor-opaque:var(--yn-code)!important;\n --app-color-background-elevated-primary:var(--yn-input)!important;\n --app-color-background-elevated-primary-opaque:var(--yn-input)!important;\n --app-color-background-elevated-secondary:var(--yn-input)!important;\n --app-color-background-elevated-secondary-opaque:var(--yn-input)!important;\n --app-color-background-elevated-tertiary-opaque:var(--yn-sidebar)!important;\n --app-color-background-under:var(--yn-sidebar)!important;\n --app-color-text-foreground:var(--yn-ink)!important;\n --app-color-text-foreground-secondary:var(--yc-weak)!important;\n --app-color-text-foreground-tertiary:var(--yc-weak)!important;\n --app-color-text-secondary:var(--yc-weak)!important;\n --app-color-text-tertiary:var(--yc-weak)!important;\n --app-color-text-emphasis:var(--yn-ink)!important;\n --app-color-text-accent:var(--yc-link)!important;\n --app-color-text-button-secondary:var(--yn-ink)!important;\n --app-color-text-button-tertiary:var(--yc-weak)!important;\n --app-color-icon-primary:var(--yn-ink)!important;\n --app-color-icon-secondary:var(--yc-weak)!important;\n --app-color-icon-tertiary:var(--yc-weak)!important;\n --app-color-icon-accent:var(--yc-link)!important;\n --app-color-border:var(--yc-edge)!important;\n --color-token-foreground:var(--yn-ink)!important;\n --color-token-description-foreground:var(--yc-weak)!important;\n --color-token-text-primary:var(--yn-ink)!important;\n --color-token-text-secondary:var(--yc-weak)!important;\n --color-token-text-tertiary:var(--yc-weak)!important;\n --color-token-text-link-foreground:var(--yc-link)!important;\n --color-token-main-surface-primary:var(--yn-canvas)!important;\n --color-token-main-surface-secondary:var(--yn-sidebar)!important;\n --color-token-side-bar-background:var(--yn-sidebar)!important;\n --color-token-editor-foreground:var(--yn-ink)!important;\n --color-token-input-background:var(--yn-input)!important;\n --color-token-input-foreground:var(--yn-ink)!important;\n --color-token-list-hover-background:var(--yc-hover)!important;\n --color-token-list-active-selection-background:var(--yn-bubble)!important;\n --color-token-list-active-selection-foreground:var(--yn-ink)!important;\n --color-token-button-background:var(--yn-accent)!important;\n --color-token-button-foreground:var(--yn-onAccent)!important;\n --color-token-border:var(--yc-edge)!important;\n --color-text:var(--yn-ink)!important;\n --color-text-foreground:var(--yn-ink)!important;\n --color-text-emphasis:var(--yn-ink)!important;\n --color-text-prose:var(--yn-ink)!important;\n --color-text-inverse:var(--yn-canvas)!important;\n --color-text-primary:var(--yn-ink)!important;\n --color-text-primary-ghost:var(--yn-ink)!important;\n --color-text-primary-outline:var(--yn-ink)!important;\n --color-text-primary-soft:var(--yn-ink)!important;\n --color-text-secondary:var(--yc-weak)!important;\n --color-text-tertiary:var(--yc-weak)!important;\n --color-text-disabled:var(--yn-muted)!important;\n --color-text-secondary-ghost:var(--yc-weak)!important;\n --color-text-secondary-ghost-hover:var(--yn-ink)!important;\n --color-text-primary-ghost-hover:var(--yn-ink)!important;\n --color-text-secondary-outline:var(--yn-ink)!important;\n --color-text-secondary-outline-hover:var(--yn-ink)!important;\n --color-text-secondary-soft:var(--yn-ink)!important;\n --color-text-secondary-soft-alt:var(--yn-ink)!important;\n --color-text-accent-ghost:var(--yn-ink)!important;\n --color-text-accent-ghost-hover:var(--yc-link)!important;\n --color-background-secondary-ghost-hover:var(--yc-hover)!important;\n --color-background-secondary-ghost-active:var(--yc-hover)!important;\n --color-background-secondary-soft:var(--yn-input)!important;\n --color-background-secondary-soft-hover:var(--yn-bubble)!important;\n --color-background-primary-soft:var(--yn-input)!important;\n --color-background-primary-ghost-hover:var(--yc-hover)!important;\n --color-foreground:var(--yn-ink)!important;\n --color-description:var(--yc-weak)!important;\n --color-surface:var(--yn-canvas)!important;\n --color-surface-canvas:var(--yn-canvas)!important;\n --color-surface-card:var(--yn-input)!important;\n --color-surface-elevated:var(--yn-input)!important;\n --color-surface-elevated-secondary:var(--yn-input)!important;\n --color-surface-secondary:var(--yn-sidebar)!important;\n --color-surface-tertiary:var(--yn-code)!important;\n --color-surface-sidebar:var(--yn-sidebar)!important;\n --color-background-surface:var(--yn-canvas)!important;\n --color-background-user-message:var(--yn-bubble)!important;\n --color-background-user-message-compact:var(--yn-bubble)!important;\n --color-text-user-message:var(--yn-ink)!important;\n --user-message-text-color:var(--yn-ink)!important;\n --color-background-composer-primary:var(--yn-accent)!important;\n --color-text-composer-primary:var(--yn-onAccent)!important;\n --color-background-composer-surface:var(--yn-input)!important;\n --color-background-composer-action-bar:var(--yn-input)!important;\n --color-border:var(--yc-edge)!important;\n --color-border-default:var(--yc-edge)!important;\n --color-border-secondary-outline:var(--yc-edge)!important;\n --color-border-subtle:color-mix(in srgb,var(--yn-ink) 16%,transparent)!important;\n --color-accent:var(--yn-accent)!important;\n --color-text-accent:var(--yc-link)!important;\n --color-text-accent-hover:var(--yn-ink)!important;\n --color-text-on-accent:var(--yn-onAccent)!important;\n --link-primary-text-color:var(--yc-link)!important;\n --link-primary-text-color-hover:var(--yn-ink)!important;\n --color-token-text-link:var(--yc-link)!important;\n --color-token-link:var(--yc-link)!important;\n --legacy-accent-link:var(--yc-link)!important;\n --codex-theme-accent-color:var(--yn-accent)!important;\n --color-token-text-muted:var(--yc-weak)!important;\n}\nhtml[data-yn-cx-active] :is(aside[data-app-shell-left-panel-appearance],aside.app-shell-left-panel,#app-shell-sidebar,nav[data-app-navigation-rail]){\n background-color:var(--yn-sidebar)!important;background-image:var(--yn-rail),var(--yn-side-pattern)!important;\n background-repeat:no-repeat,repeat!important;background-position:right center,top left!important;\n background-size:4px 100%,var(--yn-side-size,auto)!important;color:var(--yn-ink)!important;\n --color-surface:var(--yn-sidebar)!important;--app-color-background-surface:var(--yn-sidebar)!important\n}\nhtml[data-yn-cx-active] :is(aside[data-app-shell-left-panel-appearance],aside.app-shell-left-panel,#app-shell-sidebar,nav[data-app-navigation-rail]) :is([aria-current=page],[aria-selected=true],[data-active=true],.sidebar-item:hover):not(:is([aria-current=page],[aria-selected=true],[data-active=true],.sidebar-item:hover) *){\n background-color:var(--yn-bubble)!important;color:var(--yn-ink)!important;\n border-radius:var(--yn-button-radius);box-shadow:inset 3px 0 var(--yn-accent)\n}\nhtml[data-yn-cx-active] :is([data-app-shell-titlebar],[data-app-shell-main-titlebar]){\n background:var(--yn-canvas)!important;color:var(--yn-ink)!important\n}\n[data-yc-host]{isolation:isolate!important;background:var(--yn-canvas)!important;color:var(--yn-ink)!important}\n[data-yc-position]{position:relative}\n[data-yc-host] [data-yc-plane], [data-yc-host] :is([data-home-feed-viewport],.thread-scroll-container,[data-app-shell-page-surface]){background-color:transparent!important;background-image:none!important}\n#yanami-cx-art-stage{position:absolute;inset:0;overflow:hidden;pointer-events:none;user-select:none;z-index:-1}\n#yanami-cx-art-stage .yn-v4-art{position:absolute;inset:0;background-size:cover;background-repeat:no-repeat}\n/* Match the slider exactly. No second wash over the centre of the art. */\n[data-yc-scene=home] [data-yc-expand]{width:100%!important;max-width:100%!important}\n[data-yc-host] [data-yc-hero]{\n box-sizing:border-box;width:var(--yn-home-width)!important;max-width:calc(100% - 40px)!important;\n flex:none!important;align-self:flex-start!important;margin-inline:5% auto!important;\n}\n[data-yc-dock$=right] [data-yc-hero]{align-self:flex-end!important;margin-inline:auto 5%!important}\n[data-yc-dock^=lower] [data-yc-hero]{margin-block-start:auto!important;margin-block-end:clamp(20px,5vh,72px)!important}\n[data-yc-dock=bottom] [data-yc-hero]{width:calc(100% - 36px)!important;margin: auto 18px 22px!important;align-self:center!important}\n[data-yc-scene=home]:has(#yanami-cx-caption) :is([data-testid=\"home-icon\"],[data-yc-plane]>h1:not(:has(button,a,input))){display:none!important}\n#yanami-cx-caption{width:100%;margin:0 0 18px;display:flex;pointer-events:none}\n[data-yc-dock$=right] #yanami-cx-caption{justify-content:flex-end}\n#yanami-cx-caption .yn-heading {\n display:inline-flex;gap:.6em;align-items:center;max-width:100%;box-sizing:border-box;\n padding:.55em .78em;color:var(--yn-ink);background:var(--yn-input);border:var(--yn-border);\n border-radius:var(--yn-radius);font:650 clamp(18px,2vw,29px)/1.35 var(--yn-display);text-wrap:balance\n}\n#yanami-cx-caption .yn-sign{flex:none;display:inline-block;box-sizing:border-box;width:.82em;height:.82em}\n[data-yc-host] [data-yc-editor]{\n position:relative;box-sizing:border-box;isolation:isolate;\n background:color-mix(in srgb,var(--yn-input) var(--yc-glass,100%),transparent)!important;\n color:var(--yn-ink)!important;border:var(--yn-border)!important;border-radius:var(--yn-radius)!important;\n box-shadow:var(--yn-shadow)!important;--color-surface:var(--yn-input);--app-color-background-surface:var(--yn-input)\n}\n[data-yc-host] [data-yc-editor]:before{\n content:\"\";position:absolute;pointer-events:none;inset:0;z-index:1;border-radius:inherit;background:var(--yn-trim)\n}\n[data-yc-host] [data-yc-editor]:hover{box-shadow:var(--yn-hover)!important}\n[data-yc-host] [data-yc-editor]:focus-within{box-shadow:var(--yn-focus)!important;border-color:var(--yn-accent)!important}\n[data-yc-host] [data-yc-editor] :is([contenteditable=true],textarea,.ProseMirror){color:var(--yn-ink)!important;caret-color:var(--yn-accent)!important;background:transparent!important}\n[data-yc-editor] [data-placeholder]:before,[data-yc-editor] textarea::placeholder{color:var(--yn-muted)!important}\n[data-yc-editor] button:is([type=submit],[aria-label=\"发送\"],[aria-label=\"Send\"],[aria-label=\"发送消息\"]):not(:disabled){\n background:var(--yn-accent)!important;color:var(--yn-onAccent)!important;border-radius:var(--yn-button-radius)!important\n}\n/* Only the actual prompt bubble gets a fill. The two row markers also\n   wrap metadata, action buttons, attachments and reserved empty space. */\n[data-yc-scene=thread] [data-user-message-bubble] {\n color:var(--yn-ink)!important;--user-message-text-color:var(--yn-ink);\n background-color:var(--yn-bubble)!important;border-radius:var(--yn-bubble-radius);\n box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--yn-line) 26%,transparent);\n}\nhtml[data-yn-cx-theme=\"42\"] :is([data-yc-scene=thread] [data-user-message-bubble],.ys .ys-q){\n background-color:color-mix(in srgb,var(--yn-bubble) 60%,var(--yn-input))!important;\n border-radius:14px 14px 5px 14px;\n}\n[data-yc-host] :is([data-message-author-role=assistant],[data-local-conversation-final-assistant],.markdown){\n color:var(--yn-ink);--tw-prose-body:var(--yn-ink);--tw-prose-headings:var(--yn-ink);--tw-prose-links:var(--yn-accent);--tw-prose-code:var(--yn-codeInk)\n}\n[data-yc-host] :is(.markdown,[data-message-author-role],[data-local-conversation-final-assistant]) pre:not(.monaco-editor pre){\n background-color:var(--yn-code)!important;color:var(--yn-codeInk);outline:var(--yn-code-rule);outline-offset:-1px;border-radius:var(--yn-small-radius)\n}\n[data-yc-host] :is(.markdown,[data-message-author-role]) a{color:var(--yn-accent)}\n[data-yc-host] :is([data-variant=think],[data-yn-activity]){border-inline-start:var(--yn-think-rule);color:var(--yn-muted);padding-left:12px}\n#yanami-cx-menu{\n display:flex;align-items:center;box-sizing:border-box;gap:8px;min-height:29px;width:100%;padding:4px 9px;cursor:pointer;\n color:inherit;border:0;background:transparent;border-radius:7px;font:500 14px var(--yn-ui,-apple-system,sans-serif);\n -webkit-app-region:no-drag;pointer-events:auto;white-space:nowrap\n}\n#yanami-cx-menu svg{color:currentColor;opacity:.8;flex:none}\n#yanami-cx-menu kbd{font:inherit;color:inherit;opacity:.54;margin-left:auto}\n#yanami-cx-menu:is(:hover,:focus-visible){background:color-mix(in srgb,currentColor 10%,transparent)}\n#yanami-cx-gallery-backdrop[open]{pointer-events:auto}\n#yanami-cx-gallery-backdrop{\n position:fixed;inset:0;margin:auto;border:1px solid color-mix(in srgb,currentColor 17%,transparent);padding:0;\n width:min(992px,calc(100vw - 64px));max-width:none;max-height:calc(100dvh - 56px);\n background:var(--yn-canvas,Canvas);color:var(--yn-ink,CanvasText);border-radius:18px;overflow:hidden;\n box-shadow:0 18px 95px #0006;-webkit-app-region:no-drag;text-align:start;isolation:isolate\n}\n#yanami-cx-gallery-backdrop::backdrop{background:#08111e66;backdrop-filter:blur(4px)}\n#yanami-cx-gallery-backdrop .yc-scroll{box-sizing:border-box;padding:24px 30px 18px;max-height:calc(100dvh - 58px);overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable}\n#yanami-cx-gallery-backdrop .ys-head{padding-right:36px}\n#yc-close{display:grid;place-items:center;width:30px;height:30px;border:0;border-radius:50%;background:color-mix(in srgb,currentColor 8%,transparent);color:inherit;position:absolute;top:21px;right:21px;cursor:pointer;z-index:5}\n#yc-close:hover{background:color-mix(in srgb,currentColor 16%,transparent)}\n#yanami-cx-gallery-backdrop .ys img{max-width:none}\n.yn-opening{font-family:var(--yn-ui,-apple-system,sans-serif)}\nhtml[data-yn-preset=\"bauhaus-grid\"] { --yn-side-size:48px 48px; }\nhtml[data-yn-preset=\"rain-glint\"] .yn-sign { background:repeating-linear-gradient(112deg,transparent 0 3px,var(--yn-accent) 3px 5px,transparent 5px 8px); }\nhtml[data-yn-preset=\"booth-menu\"] .yn-sign { border:3px double var(--yn-accent); border-radius:50% 50% 2px 2px; }\nhtml[data-yn-preset=\"furin-washi\"] .yn-sign { border-radius:50% 50% 25% 25%; border:1.5px solid var(--yn-accent); border-bottom:4px solid var(--yn-second); }\nhtml[data-yn-preset=\"taisho-kasuri\"] .yn-sign { background:repeating-linear-gradient(135deg,var(--yn-accent) 0 3px,var(--yn-input) 3px 4px,var(--yn-second) 4px 7px); transform:scale(.76) rotate(45deg); }\nhtml[data-yn-preset=\"citypop-groove\"] .yn-sign { border-radius:50%; background:repeating-radial-gradient(circle,var(--yn-accent) 0 2px,var(--yn-input) 2px 3px,var(--yn-second) 3px 4px,var(--yn-input) 4px 6px); }\nhtml[data-yn-preset=\"detective-folio\"] .yn-sign { border:2px solid var(--yn-accent); border-radius:50%; width:.65em;height:.65em;box-shadow:3px 4px 0 -1px var(--yn-input),5px 6px 0 -2px var(--yn-accent); }\nhtml[data-yn-preset=\"island-weave\"] .yn-sign { border-radius:60% 12% 60% 12%; background:repeating-linear-gradient(45deg,#DABA78 0 2px,#527F6D 2px 3px); }\nhtml[data-yn-preset=\"pajama-quilt\"] .yn-sign { border-radius:50%; box-shadow:inset -5px -2px var(--yn-second); }\nhtml[data-yn-preset=\"bauhaus-grid\"] .yn-sign { background:linear-gradient(90deg,var(--yn-second) 48%,transparent 48% 55%,var(--yn-accent) 55%);border-block-end:4px solid #E7BA23; }\nhtml[data-yn-preset=\"pencil-notebook\"] .yn-sign { background:repeating-linear-gradient(140deg,transparent 0 3px,var(--yn-accent) 3px 4px,transparent 4px 6px);border-bottom:2px solid var(--yn-second); transform:rotate(-8deg); }\n\n[data-yc-scene=thread] [data-yc-editor]{border:1px solid transparent!important;outline:var(--yn-border)!important;outline-offset:-1px}\n[data-yc-scene=thread] [data-yc-editor]:focus-within{outline-color:var(--yn-accent)!important}\n\nhtml[data-yn-cx-active] [data-yc-host] :is([data-message-author-role],[data-local-conversation-final-assistant]) :is(p,li,h1,h2,h3,h4):not(pre *,[role=dialog] *){color:var(--yn-ink)}\n[data-yc-editor] :is(.bg-surface,[class*=\"bg-token-input-background\"]):has([contenteditable=true]){background:transparent!important}\n[data-yc-scene=home][data-yc-dock=bottom] [data-yc-hero]{margin-block:auto 24px!important}\nhtml[data-yn-cx-active] [role=menu]:has(#yanami-cx-menu){--color-text:var(--yn-ink);--color-text-secondary:var(--yn-muted);--color-surface:var(--yn-input);color:var(--yn-ink);background-color:var(--yn-input)}\n#yanami-cx-menu:focus-visible{outline:2px solid var(--yn-accent,Highlight);outline-offset:-2px}\n\n/* These cards can be floating, docked or in a portal. Paint the actual\n   card and never the full-window pointer-events-none positioning host. */\nhtml[data-yn-cx-active] :is([data-summary-panel-variant],[data-pip-obstacle=\"thread-summary-panel-popover\"]) {\n --color-surface:var(--yn-input)!important;\n --app-color-background-surface:var(--yn-input)!important;\n --color-surface-card:var(--yn-input)!important;\n --color-surface-elevated:var(--yn-input)!important;\n --color-surface-secondary:var(--yn-sidebar)!important;\n --color-background-card:var(--yn-input)!important;\n background:var(--yn-input)!important;color:var(--yn-ink)!important;\n border-color:var(--yc-edge)!important;\n box-shadow:inset 0 0 0 1px var(--yc-edge),0 8px 24px #0001!important;\n}\nhtml[data-yn-cx-active] :is([data-summary-panel-variant],[data-pip-obstacle=\"thread-summary-panel-popover\"]) :is(.bg-surface-card,.bg-surface,.bg-surface-elevated){\n background-color:var(--yn-input)!important;color:var(--yn-ink)!important\n}\nhtml[data-yn-cx-active] [data-summary-panel-variant] :is(hr,.border-default,.border-subtle){border-color:var(--yc-edge)!important}\nhtml[data-yn-cx-active] [data-summary-panel-variant] :is(button,[role=button],a[href]):hover:not(:disabled){\n background-color:var(--yc-hover)!important\n}\n\n/* The framed outer editor owns the translucent fill. The inner native\n   composer paints an independent blur, pseudo-elements and colour tokens. */\nhtml[data-yn-cx-active] :is([data-yc-editor],[data-composer-surface-variant],[data-codex-composer-root],[data-composer-footer-responsive]){\n --composer-mode-color:var(--yn-ink)!important;\n --composer-dropdown-label-color:var(--yn-ink)!important;\n --composer-dropdown-label-value-color:var(--yn-ink)!important;\n --composer-editor-placeholder-opacity:1!important;\n --opacity-composer-placeholder:1!important;\n --composer-reply-background:var(--yn-sidebar)!important;\n --color-text-toolbar-action:var(--yc-weak)!important;\n --color-background-composer-action-bar:transparent!important;\n --composer-background-color:var(--yn-input)!important;\n --composer-layout-surface-background:var(--yn-input)!important;\n --composer-layout-surface-fill:var(--yn-input)!important;\n --composer-layout-surface-backdrop-filter:none!important;\n --color-surface:var(--yn-input)!important;\n --app-color-background-surface:var(--yn-input)!important;\n}\nhtml[data-yn-cx-active] [data-yc-editor] :is([data-composer-surface-variant],[data-composer-layout],[data-composer-appearance],[data-composer-footer-responsive],[data-codex-composer-root],.bg-composer-surface,.bg-composer-action-bar) {\n --composer-background-color:transparent!important;\n --composer-layout-surface-background:transparent!important;\n --composer-layout-surface-fill:transparent!important;\n --composer-layout-surface-shadow:none!important;\n --color-background-composer-surface:transparent!important;\n background:transparent!important;box-shadow:none!important;backdrop-filter:none!important;\n}\nhtml[data-yn-cx-active] [data-yc-editor] [data-composer-surface-variant]{border-color:transparent!important}\nhtml[data-yn-cx-active] [data-yc-editor] :is([contenteditable=true],textarea,.ProseMirror){\n color:var(--yn-ink)!important;-webkit-text-fill-color:var(--yn-ink)!important;caret-color:var(--yn-accent)!important\n}\nhtml[data-yn-cx-active] [data-yc-editor] [data-placeholder]::before,\nhtml[data-yn-cx-active] [data-yc-editor] [data-placeholder]::after,\nhtml[data-yn-cx-active] [data-yc-editor] textarea::placeholder,\nhtml[data-yn-cx-active] [data-yc-editor] :is(.placeholder,[data-slate-placeholder],[data-composer-placeholder]){\n color:var(--yc-weak)!important;-webkit-text-fill-color:var(--yc-weak)!important;opacity:1!important\n}\nhtml[data-yn-cx-active] [data-yc-editor] :is(.bg-composer-primary,button[type=submit],button[aria-label=\"发送\"],button[aria-label=\"Send\"],button[aria-label=\"发送消息\"]):not(:disabled){\n color:var(--yn-onAccent)!important;background-color:var(--yn-accent)!important;\n --button-text-color:var(--yn-onAccent)!important;--button-background-color:var(--yn-accent)!important\n}\n\n/* Use the foreground of the actual control, including icons using\n   currentColor. Leave destructive, permissions, status and diff colours alone. */\nhtml[data-yn-cx-active] :is([data-yc-editor],[data-summary-panel-variant],[data-app-shell-titlebar],[data-app-shell-main-titlebar],[data-app-shell-header-toolbar],[data-app-navigation-rail],aside[data-app-shell-left-panel-appearance],aside.app-shell-left-panel,#app-shell-sidebar,[role=menu]:has(#yanami-cx-menu)){\n --color-text-toolbar-action:var(--yc-weak)!important;\n --color-text-primary-outline-hover:var(--yn-ink)!important;\n --color-text-primary-ghost-hover:var(--yn-ink)!important;\n --color-background-primary-ghost-active:var(--yc-hover)!important;\n --color-background-secondary-outline-hover:var(--yc-hover)!important;\n --color-text-secondary-soft-alpha:var(--yn-ink)!important;\n --color-border-primary-outline:var(--yc-edge)!important;\n --color-text-mode-toggle-inactive:var(--yc-weak)!important;\n --color-text-secondary-ghost:var(--yc-weak)!important;\n}\nhtml[data-yn-cx-active] :is([data-summary-panel-variant],[data-app-shell-titlebar],[data-app-shell-main-titlebar],[data-app-shell-header-toolbar],aside[data-app-shell-left-panel-appearance],aside.app-shell-left-panel,#app-shell-sidebar,[data-app-navigation-rail],[data-yc-editor])\n :is(.text-default,.text-primary,.text-emphasis,.text-token-foreground,.text-secondary-ghost,.text-primary-ghost,.text-toolbar-action,.conversation-header-control){\n color:var(--yn-ink)!important\n}\nhtml[data-yn-cx-active] :is([data-yc-host],[data-summary-panel-variant],[data-app-shell-titlebar],[data-app-shell-main-titlebar],aside[data-app-shell-left-panel-appearance],#app-shell-sidebar,[data-app-navigation-rail])\n :is(.text-secondary,.text-tertiary,.text-token-description-foreground,.text-token-text-secondary,.text-token-text-tertiary,.text-codex-description):not(pre *,[data-code-block-source] *){\n color:var(--yc-weak)!important\n}\nhtml[data-yn-cx-active] :is([data-app-shell-titlebar],[data-app-shell-main-titlebar],[data-app-shell-header-toolbar],aside[data-app-shell-left-panel-appearance],aside.app-shell-left-panel,#app-shell-sidebar,[data-app-navigation-rail],[data-summary-panel-variant])\n :is(button,[role=button]):not(:disabled,[aria-disabled=true],[data-variant=danger],[data-color=danger],[data-variant=solid],[aria-pressed=true],.bg-accent-solid,.bg-primary-solid,.bg-neutral-solid,.text-danger){\n --button-text-color:var(--yn-ink)!important;--button-text-color-hover:var(--yn-ink)!important;\n --button-icon-color:var(--yc-weak)!important;color:var(--yn-ink)!important\n}\nhtml[data-yn-cx-active] [data-user-message-bubble],\nhtml[data-yn-cx-active] [data-user-message-bubble] :is([data-markdown-text-tone=user-message],.text-user-message,.whitespace-pre-wrap,.whitespace-pre-line,.break-words,.text-prose,[data-message-text],p):not(pre *,code *){\n --color-text-user-message:var(--yn-ink)!important;--user-message-text-color:var(--yn-ink)!important;\n color:var(--yn-ink)!important\n}\nhtml[data-yn-cx-active] [data-yc-host] :is(.markdown,[data-markdown-text-tone],[data-message-author-role=assistant],[data-local-conversation-final-assistant],[data-turn-response])\n :is(a[href],.text-link-primary,[data-file-link],[data-link],[role=link],.text-token-text-link-foreground):not(pre *,[data-code-block-source] *,[role=dialog] *){\n --link-primary-text-color:var(--yc-link)!important;\n --link-primary-text-color-hover:var(--yn-ink)!important;\n color:var(--yc-link)!important;text-decoration:underline;\n background-color:color-mix(in srgb,var(--yn-canvas) 90%,transparent);box-decoration-break:clone;\n border-radius:3px;text-underline-offset:.2em;\n text-decoration-color:color-mix(in srgb,currentColor 52%,transparent);\n}\nhtml[data-yn-cx-active] [data-yc-host] :is(.markdown,[data-markdown-text-tone],[data-local-conversation-final-assistant],[data-message-author-role=assistant],[data-turn-response]) :is(a[href],.text-link-primary,[role=link]) :is(span,svg,code):not(pre *){\n color:inherit!important\n}\nhtml[data-yn-cx-active] [data-yc-host] :is(.markdown,[data-local-conversation-final-assistant],[data-message-author-role=assistant]) :is(a[href],.text-link-primary,[role=link]):hover{color:var(--yn-ink)!important}\n";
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

})