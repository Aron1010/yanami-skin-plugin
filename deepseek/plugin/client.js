(function(){
"use strict";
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
  const once=Symbol.for('yanami.desktop.intro.seen');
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
        document.body.appendChild(wrap);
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
    const surface=document.querySelector('[data-conversation-content], [data-sidebar-scrollport]');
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
    watcher.observe(document.body,{childList:true,subtree:true});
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
    if(!row)return '<section class="ys-original">'+icon('picture')+'<div><strong>DeepSeek 原版</strong><small>已使用「通用设置」中的外观。选择下方任意一张，重新启用主题。</small></div></section>';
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
    const names={home:'首页背景',thread:'对话背景',glass:'输入框不透明度',blur:'背景模糊',zoom:'画面缩放',x:'水平焦点',y:'垂直焦点'};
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
      const notice=!s.row?'当前使用 DeepSeek 原版。选用八奈见主题后，开场动画就能随主题播放。':
        p.focus?'专注模式已开启，启动时跳过动画。':
        matchMedia('(prefers-reduced-motion: reduce)').matches?'系统已开启「减少动态效果」，启动时跳过动画。':
        p.opening?'点击画面、按 Esc 或开始输入即可跳过。':'开场已关闭，仍可手动试看。';
      const photo=s.row?
        '<div class="ys-op-still"><img alt="" draggable="false" src="'+esc(asset(s.row.thumb))+'">'+
        button('replay',icon('play')+'播放开场','ys-replay')+'</div>':preview(s);
      return '<div class="ys-layout ys-op-layout"><div class="ys-side">'+photo+
        (s.row?'<div class="ys-op-caption"><strong>'+esc(s.row.shortName)+'</strong><small>'+esc(s.title)+'</small></div>':'')+
        '</div><div class="ys-box">'+switcher('opening','启动时播放','每次打开桌面主窗口时，跟随当前主题播放。')+
        '<div class="ys-op-time"><strong>播放时长</strong><div class="ys-modes">'+
        [1600,2400,3400,4000].map(ms=>button('length:'+ms,(ms/1000).toFixed(1)+' 秒','',p.openingMs===ms)).join('')+
        '</div></div>'+switcher('acting','人物动作','眨眼、歪头、微笑。关闭后保留原来的镜头和光效。')+
        '<small style="margin-top:14px">'+notice+'</small></div></div>';
    }
    if(tab==='gallery')return (expanded||!s.row?preview(s):'')+gallery();
    const below=tab==='adjust'
      ?'<div class="ys-help"><span>放大后可拖动画面调整构图</span>'+button('reset',icon('reset')+'重置本套','ys-plain')+'</div>'+
       '<div class="ys-box">'+switcher('focus','专注模式','在所有主题中隐藏插画，保留配色和控件样式。')+'</div>'
      :'<div class="ys-box">'+switcher('greeting','分时问候','在早晨、午休和深夜换一句问候。关闭后使用每套主题的原句。')+'</div>';
    return '<div class="ys-layout"><div class="ys-side">'+preview(s)+below+'</div>'+(tab==='adjust'?adjust(s):autoPanel())+'</div>';
  }
  function updateArtwork() {
    const s=store.view, wall=$('.ys-wall');
    if(!s.row||!wall)return;
    const look=s.look;
    Object.assign(wall.style,wallpaper(s,scene==='home'));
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
      '<div class="ys-head"><div><span class="ys-kicker">YANAMI <i></i> STUDIO</span><div class="ys-title"><h2>'+esc(s.row?.shortName||'DeepSeek 原版')+'</h2><span>'+tags[store.prefs.mode]+'</span></div></div>'+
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
    if(act==='length'){store.set({openingMs:Number(id)});return;}
    if(act==='expand'){expanded=!expanded;render();return;}
    if(act==='tab'){tab=id;scene='home';render();return;}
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

window.__ModuleLoader__.load({
  id:'dsh-yanami-blue',
  factory(require) {
    const React=require('react'), h=React.createElement;
    const {catalog,css}={"catalog":{"defaultTheme":"06","original":{"id":"original","number":"11","shortName":"DeepSeek 原版","cardMeta":{"order":11,"badge":"宿主原版","subtitle":"原生界面 · 沿用外观设置","description":"使用 DeepSeek 自带的首页、侧栏和输入框。浅色、深色或跟随系统，沿用「通用设置」里的外观选择。"},"thumbs":{"light":"native/original-light.jpg","dark":"native/original-dark.jpg"}},"variants":{"11":{"id":"11","displayName":"丰桥祇园夏祭·牵牛花浴衣","shortName":"祇园风铃","appearance":"light","preset":"furin-washi","dock":"left","hero":"11-gion-yukata-furin-4k.jpg","thumb":"thumbs/11-gion-yukata-furin.jpg","cardMeta":{"order":4,"badge":"日间护眼","subtitle":"薄荷水彩 · 琉璃风铃","description":"白底牵牛花浴衣与蓝夏威夷刨冰，清透薄荷水彩底配悬挂短册细节，日间阅读清爽不刺眼。","miniDock":"left"},"copywriting":{"emptyStateTitle":"听，风铃响了","composerPlaceholder":"在风铃下写一句…"},"tokens":{"--yn-canvas":"#ECF8F6","--yn-sidebar":"#E3F3F0","--yn-input":"#F8FFFC","--yn-bubble":"#D7EEED","--yn-ink":"#173842","--yn-muted":"#46676C","--yn-accent":"#146B75","--yn-second":"#315BA1","--yn-line":"#759E9B","--yn-code":"#E5F2EF","--yn-codeInk":"#244E56","--yn-onAccent":"#F5FFFC","--yn-scheme":"light","--yn-position":"76% 47%","--yn-align":"flex-start","--yn-home-width":"clamp(380px,51%,740px)","--yn-home-narrow-width":"100%","--yn-margin":"3.5% 0","--yn-display":"\"Songti SC\",\"Hiragino Mincho ProN\",serif","--yn-ui":"-apple-system,BlinkMacSystemFont,\"PingFang SC\",sans-serif","--yn-radius":"4px 20px 20px 15px","--yn-small-radius":"16px 3px 18px 10px","--yn-bubble-radius":"16px 3px 18px 10px","--yn-button-radius":"16px 16px 4px 16px","--yn-border":"1px solid var(--yn-line)","--yn-shadow":"0 3px 0 #91C6BC88, 0 9px 20px #438E8A19","--yn-hover":"0 4px 0 #91C6BC99, 0 8px 16px #438E8A25","--yn-focus":"0 0 0 2px #146B75, 0 5px 0 #A9D9CD","--yn-trim":"linear-gradient(#315BA1,#315BA1) right 24px top / 1px 11px no-repeat, linear-gradient(165deg,#79C1B8 0 68%,#3B8194 69%) right 21px top 10px / 7px 15px no-repeat","--yn-rail":"linear-gradient(180deg,#417BAD,#ABDCD4 44%,#3562A4 82%,#DEEDE9)","--yn-side-pattern":"radial-gradient(ellipse at 12% 12%,#96D8CD4D,transparent 38%),radial-gradient(ellipse at 95% 83%,#90AED832,transparent 40%)","--yn-think-rule":"2px dotted var(--yn-accent)","--yn-code-rule":"2px solid #93B9B4","--yn-placeholder":"\"在风铃下写一句…\"","--dsw-alias-bg-base":"#ECF8F6","--dsw-alias-bg-layer-1":"#ECF8F6","--dsw-specific-sidebar-fill":"#E3F3F0","--dsw-specific-sidebar-tint":"#E3F3F0","--dsw-specific-sidebar-glass-fill":"#E3F3F0","--dsw-specific-sidebar-glass-collapsed-fill":"#E3F3F0","--dsw-alias-bg-module-platform":"#E3F3F0","--dsw-alias-bg-layer-2":"#E3F3F0","--dsw-specific-input-major":"#F8FFFC","--dsw-specific-menu":"#F8FFFC","--dsw-alias-card-fill":"#F8FFFC","--dsw-alias-bg-layer-3":"#F8FFFC","--dsw-alias-button-floating-fill":"#F8FFFC","--dsw-specific-bubble":"#D7EEED","--dsw-specific-sidebar-nav-item-active":"#D7EEED","--dsw-specific-sidebar-glass-hover":"#D7EEED","--dsw-alias-interactive-bg-hover":"#D7EEED","--dsw-alias-markdown-inline-code":"#D7EEED","--dsw-alias-label-primary":"#173842","--dsw-alias-label-primary-bluish":"#173842","--dsw-alias-brand-text":"#173842","--dsw-alias-label-secondary":"#46676C","--dsw-alias-label-tertiary":"#46676C","--dsw-alias-brand-primary":"#146B75","--dsw-alias-link":"#146B75","--dsw-alias-button-primary-fill":"#146B75","--dsw-alias-state-business-primary":"#146B75","--dsw-alias-border-selected":"#146B75","--dsw-alias-trajectory-accent":"#146B75","--dsw-specific-sidebar-nav-item-active-accent":"#315BA1","--dsw-alias-label-primary-foreground":"#F5FFFC","--dsw-alias-border-l2":"#759E9B","--dsw-alias-border-l3":"#759E9B","--dsw-alias-border-l4":"#759E9B","--dsw-alias-markdown-code-block":"#E5F2EF","--dsw-alias-markdown-code-block-banner":"#E5F2EF"}},"12":{"id":"12","displayName":"京都红叶·大正浪漫袴装","shortName":"大正红叶","appearance":"light","preset":"taisho-kasuri","dock":"right","hero":"12-taisho-roman-hakama-4k.jpg","thumb":"thumbs/12-taisho-roman-hakama.jpg","cardMeta":{"order":9,"badge":"大正浪漫","subtitle":"矢羽织带 · 赭木双框","description":"蓝白矢絣和服与古风红叶回廊，温润宣纸底色搭靛蓝矢羽边栏与红棕错位投影，典雅耐看。","miniDock":"right"},"copywriting":{"emptyStateTitle":"廊下还留着一页秋天","composerPlaceholder":"落笔，写下今天的事…"},"tokens":{"--yn-canvas":"#F6ECDB","--yn-sidebar":"#E9D6BA","--yn-input":"#FFF6E5","--yn-bubble":"#F0DBBD","--yn-ink":"#42291F","--yn-muted":"#745344","--yn-accent":"#933248","--yn-second":"#294B7A","--yn-line":"#A57150","--yn-code":"#F6E7D1","--yn-codeInk":"#51372F","--yn-onAccent":"#FFF5DA","--yn-scheme":"light","--yn-position":"27% 48%","--yn-align":"flex-end","--yn-home-width":"clamp(380px,51%,740px)","--yn-home-narrow-width":"100%","--yn-margin":"0 3.5%","--yn-display":"\"Songti SC\",\"Hiragino Mincho ProN\",serif","--yn-ui":"-apple-system,BlinkMacSystemFont,\"PingFang SC\",sans-serif","--yn-radius":"2px 2px 12px 2px","--yn-small-radius":"2px 10px 2px 2px","--yn-bubble-radius":"2px 10px 2px 2px","--yn-button-radius":"2px","--yn-border":"3px double #85563E","--yn-shadow":"3px 3px 0 #BC9266","--yn-hover":"4px 3px 0 #AD855D","--yn-focus":"0 0 0 2px #933248, 3px 4px 0 2px #D6AF7F","--yn-trim":"repeating-linear-gradient(135deg,#294B7A 0 4px,#E0C095 4px 6px,#933248 6px 10px,#E0C095 10px 12px) left center / 5px 79% no-repeat","--yn-rail":"repeating-linear-gradient(135deg,#77383D 0 5px,#DCC191 5px 7px,#314D74 7px 12px,#DCC191 12px 14px)","--yn-side-pattern":"repeating-linear-gradient(135deg,transparent 0 10px,#7952370A 10px 11px,transparent 11px 20px)","--yn-think-rule":"4px solid var(--yn-accent)","--yn-code-rule":"3px double #925F40","--yn-placeholder":"\"落笔，写下今天的事…\"","--dsw-alias-bg-base":"#F6ECDB","--dsw-alias-bg-layer-1":"#F6ECDB","--dsw-specific-sidebar-fill":"#E9D6BA","--dsw-specific-sidebar-tint":"#E9D6BA","--dsw-specific-sidebar-glass-fill":"#E9D6BA","--dsw-specific-sidebar-glass-collapsed-fill":"#E9D6BA","--dsw-alias-bg-module-platform":"#E9D6BA","--dsw-alias-bg-layer-2":"#E9D6BA","--dsw-specific-input-major":"#FFF6E5","--dsw-specific-menu":"#FFF6E5","--dsw-alias-card-fill":"#FFF6E5","--dsw-alias-bg-layer-3":"#FFF6E5","--dsw-alias-button-floating-fill":"#FFF6E5","--dsw-specific-bubble":"#F0DBBD","--dsw-specific-sidebar-nav-item-active":"#F0DBBD","--dsw-specific-sidebar-glass-hover":"#F0DBBD","--dsw-alias-interactive-bg-hover":"#F0DBBD","--dsw-alias-markdown-inline-code":"#F0DBBD","--dsw-alias-label-primary":"#42291F","--dsw-alias-label-primary-bluish":"#42291F","--dsw-alias-brand-text":"#42291F","--dsw-alias-label-secondary":"#745344","--dsw-alias-label-tertiary":"#745344","--dsw-alias-brand-primary":"#933248","--dsw-alias-link":"#933248","--dsw-alias-button-primary-fill":"#933248","--dsw-alias-state-business-primary":"#933248","--dsw-alias-border-selected":"#933248","--dsw-alias-trajectory-accent":"#933248","--dsw-specific-sidebar-nav-item-active-accent":"#294B7A","--dsw-alias-label-primary-foreground":"#FFF5DA","--dsw-alias-border-l2":"#A57150","--dsw-alias-border-l3":"#A57150","--dsw-alias-border-l4":"#A57150","--dsw-alias-markdown-code-block":"#F6E7D1","--dsw-alias-markdown-code-block-banner":"#F6E7D1"}},"19":{"id":"19","displayName":"黑胶唱片店·城市流行City-Pop","shortName":"黑胶海岸","appearance":"dark","preset":"citypop-groove","dock":"right","hero":"19-citypop-vinyl-coast-4k.jpg","thumb":"thumbs/19-citypop-vinyl-coast.jpg","cardMeta":{"order":5,"badge":"炫酷吸睛","subtitle":"City-Pop · 黑胶唱片纹","description":"落日棕榈海风与复古橘黄耳机，侧栏暗藏黑胶同心唱片纹，珊瑚橘与水蓝三色封套边夜感十足。","miniDock":"right"},"copywriting":{"emptyStateTitle":"海边那面唱片，听完了吗？","composerPlaceholder":"下一首，想聊什么？"},"tokens":{"--yn-canvas":"#171831","--yn-sidebar":"#252440","--yn-input":"#2A274A","--yn-bubble":"#383156","--yn-ink":"#FFEFF5","--yn-muted":"#DAC7E1","--yn-accent":"#FFAB9D","--yn-second":"#8FE4EA","--yn-line":"#B990BA","--yn-code":"#1D1D36","--yn-codeInk":"#FBE0EF","--yn-onAccent":"#392032","--yn-scheme":"dark","--yn-position":"29% 46%","--yn-align":"flex-end","--yn-home-width":"clamp(380px,51%,740px)","--yn-home-narrow-width":"100%","--yn-margin":"0 3.5%","--yn-display":"\"Helvetica Neue\",\"PingFang SC\",sans-serif","--yn-ui":"-apple-system,BlinkMacSystemFont,\"PingFang SC\",sans-serif","--yn-radius":"24px 4px 4px 24px","--yn-small-radius":"20px 2px 2px 20px","--yn-bubble-radius":"20px 2px 2px 20px","--yn-button-radius":"50%","--yn-border":"2px solid #D49CAF","--yn-shadow":"3px 3px 0 #785590, 5px 5px 0 #1D1535","--yn-hover":"4px 4px 0 #8963A6, 6px 6px 0 #201939","--yn-focus":"0 0 0 2px #8FE4EA, 4px 4px 0 2px #E8949F","--yn-trim":"linear-gradient(90deg,#FFAB9D 0 38%,#DB9ED1 38% 61%,#8FE4EA 61%) right 14px bottom 2px / 44% 3px no-repeat","--yn-rail":"linear-gradient(180deg,#8FE4EA,#B99BE5 30%,#FFAB9D 66%,#F6CC85)","--yn-side-pattern":"repeating-radial-gradient(circle at 0% 100%,transparent 0 10px,#F1ACBD0F 11px,transparent 12px 16px)","--yn-think-rule":"4px solid var(--yn-second)","--yn-code-rule":"2px solid #BA91BB","--yn-placeholder":"\"下一首，想聊什么？\"","--dsw-alias-bg-base":"#171831","--dsw-alias-bg-layer-1":"#171831","--dsw-specific-sidebar-fill":"#252440","--dsw-specific-sidebar-tint":"#252440","--dsw-specific-sidebar-glass-fill":"#252440","--dsw-specific-sidebar-glass-collapsed-fill":"#252440","--dsw-alias-bg-module-platform":"#252440","--dsw-alias-bg-layer-2":"#252440","--dsw-specific-input-major":"#2A274A","--dsw-specific-menu":"#2A274A","--dsw-alias-card-fill":"#2A274A","--dsw-alias-bg-layer-3":"#2A274A","--dsw-alias-button-floating-fill":"#2A274A","--dsw-specific-bubble":"#383156","--dsw-specific-sidebar-nav-item-active":"#383156","--dsw-specific-sidebar-glass-hover":"#383156","--dsw-alias-interactive-bg-hover":"#383156","--dsw-alias-markdown-inline-code":"#383156","--dsw-alias-label-primary":"#FFEFF5","--dsw-alias-label-primary-bluish":"#FFEFF5","--dsw-alias-brand-text":"#FFEFF5","--dsw-alias-label-secondary":"#DAC7E1","--dsw-alias-label-tertiary":"#DAC7E1","--dsw-alias-brand-primary":"#FFAB9D","--dsw-alias-link":"#FFAB9D","--dsw-alias-button-primary-fill":"#FFAB9D","--dsw-alias-state-business-primary":"#FFAB9D","--dsw-alias-border-selected":"#FFAB9D","--dsw-alias-trajectory-accent":"#FFAB9D","--dsw-specific-sidebar-nav-item-active-accent":"#8FE4EA","--dsw-alias-label-primary-foreground":"#392032","--dsw-alias-border-l2":"#B990BA","--dsw-alias-border-l3":"#B990BA","--dsw-alias-border-l4":"#B990BA","--dsw-alias-markdown-code-block":"#1D1D36","--dsw-alias-markdown-code-block-banner":"#1D1D36"}},"35":{"id":"35","displayName":"神秘侦探·格子斗篷放大镜","shortName":"黄铜侦探","appearance":"dark","preset":"detective-folio","dock":"right","hero":"35-british-detective-4k.jpg","thumb":"thumbs/35-british-detective.jpg","cardMeta":{"order":3,"badge":"卷宗探案","subtitle":"斗篷格纹 · 黄铜铆钉","description":"格纹侦探斗篷与复古煤气灯光影，输入框化作带黄铜铆钉的探案卷宗，虚线代码卡质感拉满。","miniDock":"right"},"copywriting":{"emptyStateTitle":"这桩谜案，从哪条线索说起？","composerPlaceholder":"把第一条线索放进卷宗…"},"tokens":{"--yn-canvas":"#1D201D","--yn-sidebar":"#282B25","--yn-input":"#31352E","--yn-bubble":"#3D4034","--yn-ink":"#F4ECD7","--yn-muted":"#CFC8AF","--yn-accent":"#E5C27F","--yn-second":"#9FC4AB","--yn-line":"#A18D65","--yn-code":"#21251F","--yn-codeInk":"#ECE4C8","--yn-onAccent":"#2B291F","--yn-scheme":"dark","--yn-position":"31% 45%","--yn-align":"flex-end","--yn-home-width":"clamp(380px,51%,740px)","--yn-home-narrow-width":"100%","--yn-margin":"0 3.5%","--yn-display":"\"Iowan Old Style\",\"Songti SC\",Georgia,serif","--yn-ui":"-apple-system,BlinkMacSystemFont,\"PingFang SC\",sans-serif","--yn-radius":"3px 10px 3px 10px","--yn-small-radius":"3px 9px 2px 9px","--yn-bubble-radius":"3px 9px 2px 9px","--yn-button-radius":"4px 9px 4px 9px","--yn-border":"2px solid #A18D65","--yn-shadow":"inset 0 0 0 2px #31352E,inset 0 0 0 3px #756B50,2px 3px 0 #141912","--yn-hover":"inset 0 0 0 2px #31352E,inset 0 0 0 3px #AA9167,3px 3px 0 #141912","--yn-focus":"0 0 0 2px #E5C27F,inset 0 0 0 3px #615A41,2px 3px 0 #141912","--yn-trim":"radial-gradient(circle,#F1D8A1 0 1px,#6F6146 2px,transparent 3px) left 7px top 7px / 7px 7px no-repeat,radial-gradient(circle,#F1D8A1 0 1px,#6F6146 2px,transparent 3px) right 7px bottom 7px / 7px 7px no-repeat","--yn-rail":"repeating-linear-gradient(0deg,#7F7156 0 6px,#C8AD7A 6px 7px,#413E31 7px 9px)","--yn-side-pattern":"repeating-linear-gradient(52deg,transparent 0 5px,#D5B98C0D 5px 7px),repeating-linear-gradient(-52deg,transparent 0 6px,#B6B89F0B 6px 8px)","--yn-think-rule":"5px double var(--yn-accent)","--yn-code-rule":"2px dashed #99876A","--yn-placeholder":"\"把第一条线索放进卷宗…\"","--dsw-alias-bg-base":"#1D201D","--dsw-alias-bg-layer-1":"#1D201D","--dsw-specific-sidebar-fill":"#282B25","--dsw-specific-sidebar-tint":"#282B25","--dsw-specific-sidebar-glass-fill":"#282B25","--dsw-specific-sidebar-glass-collapsed-fill":"#282B25","--dsw-alias-bg-module-platform":"#282B25","--dsw-alias-bg-layer-2":"#282B25","--dsw-specific-input-major":"#31352E","--dsw-specific-menu":"#31352E","--dsw-alias-card-fill":"#31352E","--dsw-alias-bg-layer-3":"#31352E","--dsw-alias-button-floating-fill":"#31352E","--dsw-specific-bubble":"#3D4034","--dsw-specific-sidebar-nav-item-active":"#3D4034","--dsw-specific-sidebar-glass-hover":"#3D4034","--dsw-alias-interactive-bg-hover":"#3D4034","--dsw-alias-markdown-inline-code":"#3D4034","--dsw-alias-label-primary":"#F4ECD7","--dsw-alias-label-primary-bluish":"#F4ECD7","--dsw-alias-brand-text":"#F4ECD7","--dsw-alias-label-secondary":"#CFC8AF","--dsw-alias-label-tertiary":"#CFC8AF","--dsw-alias-brand-primary":"#E5C27F","--dsw-alias-link":"#E5C27F","--dsw-alias-button-primary-fill":"#E5C27F","--dsw-alias-state-business-primary":"#E5C27F","--dsw-alias-border-selected":"#E5C27F","--dsw-alias-trajectory-accent":"#E5C27F","--dsw-specific-sidebar-nav-item-active-accent":"#9FC4AB","--dsw-alias-label-primary-foreground":"#2B291F","--dsw-alias-border-l2":"#A18D65","--dsw-alias-border-l3":"#A18D65","--dsw-alias-border-l4":"#A18D65","--dsw-alias-markdown-code-block":"#21251F","--dsw-alias-markdown-code-block-banner":"#21251F"}},"39":{"id":"39","displayName":"热带海岛度假·草帽白蕾丝","shortName":"海岛草帽","appearance":"light","preset":"island-weave","dock":"right","hero":"39-tropical-straw-hat-4k.jpg","thumb":"thumbs/39-tropical-straw-hat.jpg","cardMeta":{"order":10,"badge":"夏日海风","subtitle":"草编纹理 · 海玻璃圆角","description":"湛蓝海浪、宽檐草帽与菠萝冷饮，交错草编侧栏配海玻璃圆角卡片与浪花底边，扑面夏日活力。","miniDock":"right"},"copywriting":{"emptyStateTitle":"海风正好，坐一会儿？","composerPlaceholder":"让海风捎句话…"},"tokens":{"--yn-canvas":"#E9F8F6","--yn-sidebar":"#D6F0E8","--yn-input":"#F5FFFB","--yn-bubble":"#CDEFE7","--yn-ink":"#173D46","--yn-muted":"#3C666D","--yn-accent":"#006E79","--yn-second":"#A23F32","--yn-line":"#548C89","--yn-code":"#E1F3EF","--yn-codeInk":"#20525A","--yn-onAccent":"#F3FFFA","--yn-scheme":"light","--yn-position":"29% 44%","--yn-align":"flex-end","--yn-home-width":"clamp(361px,48.45%,703px)","--yn-home-narrow-width":"95%","--yn-margin":"0 3.5%","--yn-display":"ui-rounded,\"Hiragino Maru Gothic ProN\",\"PingFang SC\",sans-serif","--yn-ui":"-apple-system,BlinkMacSystemFont,\"PingFang SC\",sans-serif","--yn-radius":"28px 28px 8px 28px","--yn-small-radius":"21px 21px 4px 21px","--yn-bubble-radius":"21px 21px 4px 21px","--yn-button-radius":"50% 50% 23% 50%","--yn-border":"2px solid #518A86","--yn-shadow":"0 4px 0 #82BFB0,0 8px 12px #337F7919","--yn-hover":"0 5px 0 #79B8AB,0 8px 14px #337F7926","--yn-focus":"0 0 0 2px #006E79,0 5px 0 2px #D5AE65","--yn-trim":"radial-gradient(circle at 5px -1px,transparent 4px,#74BCB3 4.5px 5.5px,transparent 6px) center bottom 3px / 11px 8px repeat-x","--yn-rail":"repeating-linear-gradient(38deg,#C39959 0 3px,#F1D9A0 3px 6px,#76A999 6px 8px)","--yn-side-pattern":"repeating-linear-gradient(35deg,transparent 0 6px,#5B926614 6px 8px),repeating-linear-gradient(-35deg,transparent 0 6px,#AE9A5F18 6px 8px)","--yn-think-rule":"3px dotted var(--yn-accent)","--yn-code-rule":"2px solid #58958E","--yn-placeholder":"\"让海风捎句话…\"","--dsw-alias-bg-base":"#E9F8F6","--dsw-alias-bg-layer-1":"#E9F8F6","--dsw-specific-sidebar-fill":"#D6F0E8","--dsw-specific-sidebar-tint":"#D6F0E8","--dsw-specific-sidebar-glass-fill":"#D6F0E8","--dsw-specific-sidebar-glass-collapsed-fill":"#D6F0E8","--dsw-alias-bg-module-platform":"#D6F0E8","--dsw-alias-bg-layer-2":"#D6F0E8","--dsw-specific-input-major":"#F5FFFB","--dsw-specific-menu":"#F5FFFB","--dsw-alias-card-fill":"#F5FFFB","--dsw-alias-bg-layer-3":"#F5FFFB","--dsw-alias-button-floating-fill":"#F5FFFB","--dsw-specific-bubble":"#CDEFE7","--dsw-specific-sidebar-nav-item-active":"#CDEFE7","--dsw-specific-sidebar-glass-hover":"#CDEFE7","--dsw-alias-interactive-bg-hover":"#CDEFE7","--dsw-alias-markdown-inline-code":"#CDEFE7","--dsw-alias-label-primary":"#173D46","--dsw-alias-label-primary-bluish":"#173D46","--dsw-alias-brand-text":"#173D46","--dsw-alias-label-secondary":"#3C666D","--dsw-alias-label-tertiary":"#3C666D","--dsw-alias-brand-primary":"#006E79","--dsw-alias-link":"#006E79","--dsw-alias-button-primary-fill":"#006E79","--dsw-alias-state-business-primary":"#006E79","--dsw-alias-border-selected":"#006E79","--dsw-alias-trajectory-accent":"#006E79","--dsw-specific-sidebar-nav-item-active-accent":"#A23F32","--dsw-alias-label-primary-foreground":"#F3FFFA","--dsw-alias-border-l2":"#548C89","--dsw-alias-border-l3":"#548C89","--dsw-alias-border-l4":"#548C89","--dsw-alias-markdown-code-block":"#E1F3EF","--dsw-alias-markdown-code-block-banner":"#E1F3EF"}},"40":{"id":"40","displayName":"居家懒人睡衣·深夜追番眼罩","shortName":"深夜追番","appearance":"dark","preset":"pajama-quilt","dock":"lower-left","hero":"40-cozy-pajama-eyemask-4k.jpg","thumb":"thumbs/40-cozy-pajama-eyemask.jpg","cardMeta":{"order":6,"badge":"治愈暗色","subtitle":"睡衣格纹 · 软垫绗缝","description":"云朵眼罩配深夜卧室暖灯薯片，紫灰法兰绒格纹侧栏与枕头虚线缝边输入框，熬夜也松弛。","miniDock":"left"},"copywriting":{"emptyStateTitle":"还没睡？再看一集。","composerPlaceholder":"窝进毯子，慢慢说…"},"tokens":{"--yn-canvas":"#242137","--yn-sidebar":"#2D2942","--yn-input":"#39334E","--yn-bubble":"#48405B","--yn-ink":"#FBF0FF","--yn-muted":"#DCCAE3","--yn-accent":"#E8C4F0","--yn-second":"#F3C89A","--yn-line":"#B6A1C9","--yn-code":"#2D293E","--yn-codeInk":"#F2E4F6","--yn-onAccent":"#382B43","--yn-scheme":"dark","--yn-position":"50% 40%","--yn-align":"flex-start","--yn-home-width":"clamp(361px,48.45%,703px)","--yn-home-narrow-width":"95%","--yn-margin":"3.5% 0","--yn-display":"ui-rounded,\"Hiragino Maru Gothic ProN\",\"PingFang SC\",sans-serif","--yn-ui":"-apple-system,BlinkMacSystemFont,\"PingFang SC\",sans-serif","--yn-radius":"26px","--yn-small-radius":"20px 20px 7px 20px","--yn-bubble-radius":"20px 20px 7px 20px","--yn-button-radius":"18px","--yn-border":"2px dashed #BEA4CA","--yn-shadow":"0 5px 0 #211D30,0 8px 20px #18132150","--yn-hover":"0 5px 0 #211D30,0 9px 20px #18132168","--yn-focus":"0 0 0 2px #E8C4F0,0 5px 0 2px #48374C","--yn-trim":"radial-gradient(ellipse at center,#EACCA9 0 1px,transparent 1.8px) center bottom 4px / 10px 3px repeat-x","--yn-rail":"repeating-linear-gradient(0deg,#B0A0CA 0 5px,#574864 5px 9px)","--yn-side-pattern":"repeating-linear-gradient(0deg,transparent 0 28px,#B9A9D617 28px 33px,transparent 33px 37px),repeating-linear-gradient(90deg,transparent 0 28px,#EBC3BB12 28px 33px,transparent 33px 37px)","--yn-think-rule":"3px dashed var(--yn-second)","--yn-code-rule":"1px dashed #B5A0C3","--yn-placeholder":"\"窝进毯子，慢慢说…\"","--dsw-alias-bg-base":"#242137","--dsw-alias-bg-layer-1":"#242137","--dsw-specific-sidebar-fill":"#2D2942","--dsw-specific-sidebar-tint":"#2D2942","--dsw-specific-sidebar-glass-fill":"#2D2942","--dsw-specific-sidebar-glass-collapsed-fill":"#2D2942","--dsw-alias-bg-module-platform":"#2D2942","--dsw-alias-bg-layer-2":"#2D2942","--dsw-specific-input-major":"#39334E","--dsw-specific-menu":"#39334E","--dsw-alias-card-fill":"#39334E","--dsw-alias-bg-layer-3":"#39334E","--dsw-alias-button-floating-fill":"#39334E","--dsw-specific-bubble":"#48405B","--dsw-specific-sidebar-nav-item-active":"#48405B","--dsw-specific-sidebar-glass-hover":"#48405B","--dsw-alias-interactive-bg-hover":"#48405B","--dsw-alias-markdown-inline-code":"#48405B","--dsw-alias-label-primary":"#FBF0FF","--dsw-alias-label-primary-bluish":"#FBF0FF","--dsw-alias-brand-text":"#FBF0FF","--dsw-alias-label-secondary":"#DCCAE3","--dsw-alias-label-tertiary":"#DCCAE3","--dsw-alias-brand-primary":"#E8C4F0","--dsw-alias-link":"#E8C4F0","--dsw-alias-button-primary-fill":"#E8C4F0","--dsw-alias-state-business-primary":"#E8C4F0","--dsw-alias-border-selected":"#E8C4F0","--dsw-alias-trajectory-accent":"#E8C4F0","--dsw-specific-sidebar-nav-item-active-accent":"#F3C89A","--dsw-alias-label-primary-foreground":"#382B43","--dsw-alias-border-l2":"#B6A1C9","--dsw-alias-border-l3":"#B6A1C9","--dsw-alias-border-l4":"#B6A1C9","--dsw-alias-markdown-code-block":"#2D293E","--dsw-alias-markdown-code-block-banner":"#2D293E"}},"42":{"id":"42","displayName":"包豪斯几何构成·极简先锋","shortName":"包豪斯构成","appearance":"light","preset":"bauhaus-grid","dock":"right","hero":"42-bauhaus-geometric-4k.jpg","thumb":"thumbs/42-bauhaus-geometric.jpg","cardMeta":{"order":2,"badge":"潮流构成","subtitle":"粗黑直角 · 蓝色硬投影","description":"红黄蓝几何圆弧配粗黑直角框与蓝色硬偏移投影，柠檬黄消息气泡，平面辨识度直接拉满。","miniDock":"right"},"copywriting":{"emptyStateTitle":"从一个简单的形开始","composerPlaceholder":"在这里写下第一笔…"},"tokens":{"--yn-canvas":"#F3EFE3","--yn-sidebar":"#ECE8DA","--yn-input":"#FFFCF2","--yn-bubble":"#F3D454","--yn-ink":"#171A1F","--yn-muted":"#4F5052","--yn-accent":"#174DA0","--yn-second":"#AC3025","--yn-line":"#252528","--yn-code":"#EBE9DC","--yn-codeInk":"#17253D","--yn-onAccent":"#FFFFFF","--yn-scheme":"light","--yn-position":"24% 44%","--yn-align":"flex-end","--yn-home-width":"clamp(380px,51%,740px)","--yn-home-narrow-width":"100%","--yn-margin":"0 3.5%","--yn-display":"\"Helvetica Neue\",\"PingFang SC\",sans-serif","--yn-ui":"-apple-system,BlinkMacSystemFont,\"PingFang SC\",sans-serif","--yn-radius":"0","--yn-small-radius":"0","--yn-bubble-radius":"0","--yn-button-radius":"0","--yn-border":"3px solid #222329","--yn-shadow":"5px 5px 0 #1D4F9F","--yn-hover":"6px 6px 0 #1D4F9F","--yn-focus":"0 0 0 2px #A22D26,6px 6px 0 2px #EFC634","--yn-trim":"linear-gradient(90deg,#B6382D 0 37%,#EBC835 37% 68%,#1D4F9F 68%) right top / 64px 6px no-repeat","--yn-rail":"linear-gradient(180deg,#1D4F9F 0 34%,#EBC835 34% 62%,#B6382D 62% 82%,#23242A 82%)","--yn-side-pattern":"linear-gradient(90deg,transparent 95%,#20212610 95%),linear-gradient(0deg,transparent 95%,#20212610 95%)","--yn-think-rule":"6px solid var(--yn-second)","--yn-code-rule":"3px solid #252528","--yn-placeholder":"\"在这里写下第一笔…\"","--dsw-alias-bg-base":"#F3EFE3","--dsw-alias-bg-layer-1":"#F3EFE3","--dsw-specific-sidebar-fill":"#ECE8DA","--dsw-specific-sidebar-tint":"#ECE8DA","--dsw-specific-sidebar-glass-fill":"#ECE8DA","--dsw-specific-sidebar-glass-collapsed-fill":"#ECE8DA","--dsw-alias-bg-module-platform":"#ECE8DA","--dsw-alias-bg-layer-2":"#ECE8DA","--dsw-specific-input-major":"#FFFCF2","--dsw-specific-menu":"#FFFCF2","--dsw-alias-card-fill":"#FFFCF2","--dsw-alias-bg-layer-3":"#FFFCF2","--dsw-alias-button-floating-fill":"#FFFCF2","--dsw-specific-bubble":"#F3D454","--dsw-specific-sidebar-nav-item-active":"#F3D454","--dsw-specific-sidebar-glass-hover":"#F3D454","--dsw-alias-interactive-bg-hover":"#F3D454","--dsw-alias-markdown-inline-code":"#F3D454","--dsw-alias-label-primary":"#171A1F","--dsw-alias-label-primary-bluish":"#171A1F","--dsw-alias-brand-text":"#171A1F","--dsw-alias-label-secondary":"#4F5052","--dsw-alias-label-tertiary":"#4F5052","--dsw-alias-brand-primary":"#174DA0","--dsw-alias-link":"#174DA0","--dsw-alias-button-primary-fill":"#174DA0","--dsw-alias-state-business-primary":"#174DA0","--dsw-alias-border-selected":"#174DA0","--dsw-alias-trajectory-accent":"#174DA0","--dsw-specific-sidebar-nav-item-active-accent":"#AC3025","--dsw-alias-label-primary-foreground":"#FFFFFF","--dsw-alias-border-l2":"#252528","--dsw-alias-border-l3":"#252528","--dsw-alias-border-l4":"#252528","--dsw-alias-markdown-code-block":"#EBE9DC","--dsw-alias-markdown-code-block-banner":"#EBE9DC"}},"45":{"id":"45","displayName":"彩色铅笔手账·随性涂鸦风","shortName":"彩铅手账","appearance":"light","preset":"pencil-notebook","dock":"lower-left","hero":"45-colored-pencil-journal-4k.jpg","thumb":"thumbs/45-colored-pencil-journal.jpg","cardMeta":{"order":7,"badge":"手作手账","subtitle":"方格纸页 · 纸胶带贴边","description":"温暖彩铅画风与甜点小贴纸，真实手账横线纸面配斜纹纸胶带边角，聊天像在写一页彩色手账。","miniDock":"left"},"copywriting":{"emptyStateTitle":"今天的手账，留一页给你","composerPlaceholder":"写在这一页的空白处…"},"tokens":{"--yn-canvas":"#F9F3E6","--yn-sidebar":"#F1E9D6","--yn-input":"#FFFAEF","--yn-bubble":"#F6E6C8","--yn-ink":"#393730","--yn-muted":"#695E54","--yn-accent":"#385E9B","--yn-second":"#A64843","--yn-line":"#8E806A","--yn-code":"#F9EFDA","--yn-codeInk":"#424540","--yn-onAccent":"#FFFFFF","--yn-scheme":"light","--yn-position":"56% 40%","--yn-align":"flex-start","--yn-home-width":"clamp(361px,48.45%,703px)","--yn-home-narrow-width":"95%","--yn-margin":"3.5% 0","--yn-display":"\"Kaiti SC\",\"STKaiti\",\"Songti SC\",serif","--yn-ui":"-apple-system,BlinkMacSystemFont,\"PingFang SC\",sans-serif","--yn-radius":"5px 13px 4px 10px / 9px 5px 12px 4px","--yn-small-radius":"4px 12px 5px 8px","--yn-bubble-radius":"4px 12px 5px 8px","--yn-button-radius":"4px 9px 5px 8px","--yn-border":"1px solid #726D5E","--yn-shadow":"1px 2px 0 #B9A98A,2px 4px 0 #D6C6AB","--yn-hover":"2px 2px 0 #B4A083,3px 4px 0 #D6C6AB","--yn-focus":"0 0 0 2px #5279B2,2px 4px 0 2px #D7C29E","--yn-trim":"repeating-linear-gradient(135deg,#E5B99C 0 3px,#F5D0B6 3px 6px) right 18px top / 35px 6px no-repeat,linear-gradient(#C48380,#C48380) left 7px center / 1px 80% no-repeat","--yn-rail":"repeating-linear-gradient(0deg,#BE776B 0 2px,#ECD4A9 2px 19px)","--yn-side-pattern":"repeating-linear-gradient(0deg,transparent 0 23px,#839EBA33 23px 24px)","--yn-think-rule":"2px dashed var(--yn-accent)","--yn-code-rule":"1px dashed #867761","--yn-placeholder":"\"写在这一页的空白处…\"","--dsw-alias-bg-base":"#F9F3E6","--dsw-alias-bg-layer-1":"#F9F3E6","--dsw-specific-sidebar-fill":"#F1E9D6","--dsw-specific-sidebar-tint":"#F1E9D6","--dsw-specific-sidebar-glass-fill":"#F1E9D6","--dsw-specific-sidebar-glass-collapsed-fill":"#F1E9D6","--dsw-alias-bg-module-platform":"#F1E9D6","--dsw-alias-bg-layer-2":"#F1E9D6","--dsw-specific-input-major":"#FFFAEF","--dsw-specific-menu":"#FFFAEF","--dsw-alias-card-fill":"#FFFAEF","--dsw-alias-bg-layer-3":"#FFFAEF","--dsw-alias-button-floating-fill":"#FFFAEF","--dsw-specific-bubble":"#F6E6C8","--dsw-specific-sidebar-nav-item-active":"#F6E6C8","--dsw-specific-sidebar-glass-hover":"#F6E6C8","--dsw-alias-interactive-bg-hover":"#F6E6C8","--dsw-alias-markdown-inline-code":"#F6E6C8","--dsw-alias-label-primary":"#393730","--dsw-alias-label-primary-bluish":"#393730","--dsw-alias-brand-text":"#393730","--dsw-alias-label-secondary":"#695E54","--dsw-alias-label-tertiary":"#695E54","--dsw-alias-brand-primary":"#385E9B","--dsw-alias-link":"#385E9B","--dsw-alias-button-primary-fill":"#385E9B","--dsw-alias-state-business-primary":"#385E9B","--dsw-alias-border-selected":"#385E9B","--dsw-alias-trajectory-accent":"#385E9B","--dsw-specific-sidebar-nav-item-active-accent":"#A64843","--dsw-alias-label-primary-foreground":"#FFFFFF","--dsw-alias-border-l2":"#8E806A","--dsw-alias-border-l3":"#8E806A","--dsw-alias-border-l4":"#8E806A","--dsw-alias-markdown-code-block":"#F9EFDA","--dsw-alias-markdown-code-block-banner":"#F9EFDA"}},"05":{"id":"05","displayName":"雨后放学·透明伞风衣","shortName":"雨后放学","appearance":"dark","preset":"rain-glint","dock":"right","hero":"05-rainy-trench-coat-4k.jpg","thumb":"thumbs/05-rainy-trench-coat.jpg","cardMeta":{"order":8,"badge":"电影雨夜","subtitle":"雾蓝斜雨 · 冷暖霓虹","description":"透明雨伞折射丰桥湿润夜街光斑，雾蓝斜雨纹理侧栏与对角微透玻璃框，电影氛围拉满。","miniDock":"right"},"copywriting":{"emptyStateTitle":"雨停前，聊两句？","composerPlaceholder":"把想说的话留在伞下…"},"tokens":{"--yn-canvas":"#101B2A","--yn-sidebar":"#192839","--yn-input":"#192E42","--yn-bubble":"#243C52","--yn-ink":"#E8F5FD","--yn-muted":"#B6CFDE","--yn-accent":"#85D7FF","--yn-second":"#F7C06D","--yn-line":"#7191A3","--yn-code":"#0B1927","--yn-codeInk":"#C7EAFE","--yn-onAccent":"#102333","--yn-scheme":"dark","--yn-position":"35% 44%","--yn-align":"flex-end","--yn-home-width":"clamp(380px,51%,740px)","--yn-home-narrow-width":"100%","--yn-margin":"0 3.5%","--yn-display":"-apple-system,BlinkMacSystemFont,\"PingFang SC\",sans-serif","--yn-ui":"-apple-system,BlinkMacSystemFont,\"PingFang SC\",sans-serif","--yn-radius":"18px 5px 18px 5px","--yn-small-radius":"13px 2px 13px 13px","--yn-bubble-radius":"13px 2px 13px 13px","--yn-button-radius":"11px 3px 11px 3px","--yn-border":"1px solid var(--yn-line)","--yn-shadow":"inset 0 1px 0 #ECF9FF70, 0 6px 18px #06142160","--yn-hover":"inset 0 1px 0 #FFFFFFA0, 0 6px 21px #07132280","--yn-focus":"0 0 0 2px #85D7FF, 0 0 18px #85D7FF38","--yn-trim":"linear-gradient(90deg,transparent,#99DBFF 26%,#F7C06D 68%,transparent) center bottom / 89% 2px no-repeat","--yn-rail":"linear-gradient(180deg,#769FB7,#A5DFFB 24%,#F7C06D 76%,#314957)","--yn-side-pattern":"repeating-linear-gradient(111deg,transparent 0 28px,#ACDAF80B 29px,transparent 30px 46px)","--yn-think-rule":"3px double var(--yn-accent)","--yn-code-rule":"1px solid var(--yn-line)","--yn-placeholder":"\"把想说的话留在伞下…\"","--dsw-alias-bg-base":"#101B2A","--dsw-alias-bg-layer-1":"#101B2A","--dsw-specific-sidebar-fill":"#192839","--dsw-specific-sidebar-tint":"#192839","--dsw-specific-sidebar-glass-fill":"#192839","--dsw-specific-sidebar-glass-collapsed-fill":"#192839","--dsw-alias-bg-module-platform":"#192839","--dsw-alias-bg-layer-2":"#192839","--dsw-specific-input-major":"#192E42","--dsw-specific-menu":"#192E42","--dsw-alias-card-fill":"#192E42","--dsw-alias-bg-layer-3":"#192E42","--dsw-alias-button-floating-fill":"#192E42","--dsw-specific-bubble":"#243C52","--dsw-specific-sidebar-nav-item-active":"#243C52","--dsw-specific-sidebar-glass-hover":"#243C52","--dsw-alias-interactive-bg-hover":"#243C52","--dsw-alias-markdown-inline-code":"#243C52","--dsw-alias-label-primary":"#E8F5FD","--dsw-alias-label-primary-bluish":"#E8F5FD","--dsw-alias-brand-text":"#E8F5FD","--dsw-alias-label-secondary":"#B6CFDE","--dsw-alias-label-tertiary":"#B6CFDE","--dsw-alias-brand-primary":"#85D7FF","--dsw-alias-link":"#85D7FF","--dsw-alias-button-primary-fill":"#85D7FF","--dsw-alias-state-business-primary":"#85D7FF","--dsw-alias-border-selected":"#85D7FF","--dsw-alias-trajectory-accent":"#85D7FF","--dsw-specific-sidebar-nav-item-active-accent":"#F7C06D","--dsw-alias-label-primary-foreground":"#102333","--dsw-alias-border-l2":"#7191A3","--dsw-alias-border-l3":"#7191A3","--dsw-alias-border-l4":"#7191A3","--dsw-alias-markdown-code-block":"#0B1927","--dsw-alias-markdown-code-block-banner":"#0B1927"}},"06":{"id":"06","displayName":"深夜家庭餐厅·借来的黑西装","shortName":"深夜家庭餐厅","appearance":"dark","preset":"booth-menu","dock":"left","hero":"06-midnight-famires-blazer-4k.jpg","thumb":"thumbs/06-midnight-famires-blazer.jpg","cardMeta":{"order":1,"badge":"默认主打","subtitle":"深蓝卡座 · 黄铜双线","description":"暖黄台灯勾勒靠窗卡座与冰饮芭菲，黄铜双线菜单框与奶油色标题陪你安静写完深夜代码。","miniDock":"left"},"copywriting":{"emptyStateTitle":"今晚坐靠窗那桌吧","composerPlaceholder":"菜单之外，还有什么想聊的？"},"tokens":{"--yn-canvas":"#101827","--yn-sidebar":"#192335","--yn-input":"#243044","--yn-bubble":"#354054","--yn-ink":"#FFF1D8","--yn-muted":"#DDCBAE","--yn-accent":"#F4C575","--yn-second":"#FFAB8C","--yn-line":"#A3865A","--yn-code":"#161E2C","--yn-codeInk":"#FFE5B7","--yn-onAccent":"#302313","--yn-scheme":"dark","--yn-position":"76% 44%","--yn-align":"flex-start","--yn-home-width":"clamp(380px,51%,740px)","--yn-home-narrow-width":"100%","--yn-margin":"3.5% 0","--yn-display":"\"Songti SC\",\"Hiragino Mincho ProN\",serif","--yn-ui":"-apple-system,BlinkMacSystemFont,\"PingFang SC\",sans-serif","--yn-radius":"12px 12px 6px 6px","--yn-small-radius":"12px 12px 3px 12px","--yn-bubble-radius":"12px 12px 3px 12px","--yn-button-radius":"7px","--yn-border":"3px double var(--yn-line)","--yn-shadow":"inset 0 0 0 3px #243044, 0 3px 0 #080E1B","--yn-hover":"inset 0 0 0 3px #243044, 0 4px 0 #080E1B","--yn-focus":"0 0 0 2px #F4C575, 0 3px 0 2px #080E1B","--yn-trim":"repeating-linear-gradient(90deg,#D9B87C 0 4px,transparent 4px 9px) center top 4px / 91% 1px no-repeat","--yn-rail":"linear-gradient(90deg,#604D35,#F4C575,#725336)","--yn-side-pattern":"repeating-linear-gradient(0deg,transparent 0 38px,#F5D6A80A 39px,#060D1820 41px,transparent 43px)","--yn-think-rule":"4px double var(--yn-accent)","--yn-code-rule":"3px double var(--yn-line)","--yn-placeholder":"\"菜单之外，还有什么想聊的？\"","--dsw-alias-bg-base":"#101827","--dsw-alias-bg-layer-1":"#101827","--dsw-specific-sidebar-fill":"#192335","--dsw-specific-sidebar-tint":"#192335","--dsw-specific-sidebar-glass-fill":"#192335","--dsw-specific-sidebar-glass-collapsed-fill":"#192335","--dsw-alias-bg-module-platform":"#192335","--dsw-alias-bg-layer-2":"#192335","--dsw-specific-input-major":"#243044","--dsw-specific-menu":"#243044","--dsw-alias-card-fill":"#243044","--dsw-alias-bg-layer-3":"#243044","--dsw-alias-button-floating-fill":"#243044","--dsw-specific-bubble":"#354054","--dsw-specific-sidebar-nav-item-active":"#354054","--dsw-specific-sidebar-glass-hover":"#354054","--dsw-alias-interactive-bg-hover":"#354054","--dsw-alias-markdown-inline-code":"#354054","--dsw-alias-label-primary":"#FFF1D8","--dsw-alias-label-primary-bluish":"#FFF1D8","--dsw-alias-brand-text":"#FFF1D8","--dsw-alias-label-secondary":"#DDCBAE","--dsw-alias-label-tertiary":"#DDCBAE","--dsw-alias-brand-primary":"#F4C575","--dsw-alias-link":"#F4C575","--dsw-alias-button-primary-fill":"#F4C575","--dsw-alias-state-business-primary":"#F4C575","--dsw-alias-border-selected":"#F4C575","--dsw-alias-trajectory-accent":"#F4C575","--dsw-specific-sidebar-nav-item-active-accent":"#FFAB8C","--dsw-alias-label-primary-foreground":"#302313","--dsw-alias-border-l2":"#A3865A","--dsw-alias-border-l3":"#A3865A","--dsw-alias-border-l4":"#A3865A","--dsw-alias-markdown-code-block":"#161E2C","--dsw-alias-markdown-code-block-banner":"#161E2C"}}}},"css":"/* The frame is owned by conversation.hero.frame. Keep the transcript, its sticky\n   input, title-bar drag region and the host's workspace prompt in their original slots. */\nbody.yn-desktop { color-scheme:var(--yn-scheme); }\n.yn-desktop [data-conversation-content] { isolation:isolate; container:yn-chat / inline-size; }\n.yn-desktop [class*=\"_root\"]:has(> [class*=\"_scrollRegion\"] > [data-sidebar-scrollport]),\n.yn-desktop [class*=\"_root\"]:has(> [data-sidebar-scrollport]) {\n  position:relative; background-color:var(--yn-sidebar); background-image:var(--yn-side-pattern);\n  background-size:var(--yn-side-size,auto); border-inline-end:1px solid var(--yn-line);\n}\n.yn-desktop [class*=\"_root\"]:has(> [class*=\"_scrollRegion\"] > [data-sidebar-scrollport])::after,\n.yn-desktop [class*=\"_root\"]:has(> [data-sidebar-scrollport])::after {\n  content:\"\"; position:absolute; z-index:1; pointer-events:none; inset:0 0 0 auto; width:4px; background:var(--yn-rail);\n}\n.yn-desktop [data-sidebar-scrollport] :is([aria-current=\"page\"],[aria-selected=\"true\"],[data-active=\"true\"]),\n.yn-desktop [class*=\"_root\"]:has(> [class*=\"_scrollRegion\"] > [data-sidebar-scrollport]) [aria-current=\"page\"] {\n  color:var(--yn-ink); background-color:var(--yn-bubble); border-radius:var(--yn-button-radius);\n  box-shadow:inset 3px 0 var(--yn-accent);\n}\n.yn-desktop [data-composer-card] {\n  color:var(--yn-ink); background-color:var(--yn-input); background-image:none;\n  border:var(--yn-border); border-radius:var(--yn-radius);\n  corner-shape:round; box-shadow:var(--yn-shadow);\n  transition:box-shadow 140ms ease,border-color 140ms ease;\n}\n.yn-desktop [data-composer-card]::before {\n  content:\"\"; pointer-events:none; position:absolute; inset:0; border-radius:inherit; background:var(--yn-trim);\n}\n@media(hover:hover) { .yn-desktop [data-composer-card]:hover { box-shadow:var(--yn-hover); } }\n.yn-desktop [data-composer-card]:focus-within { border-color:var(--yn-accent); box-shadow:var(--yn-focus); }\n.yn-desktop [data-composer-input] { color:var(--yn-ink); caret-color:var(--yn-accent); }\n.yn-desktop [data-input-scroll]:has([data-placeholder^=\"发消息或创建任务\"],[data-placeholder^=\"Message or run a task\"],[data-placeholder^=\"描述你想要构建的内容\"],[data-placeholder^=\"Describe what\"]) [data-composer-placeholder] { font-size:0; }\n.yn-desktop [data-input-scroll]:has([data-placeholder^=\"发消息或创建任务\"],[data-placeholder^=\"Message or run a task\"],[data-placeholder^=\"描述你想要构建的内容\"],[data-placeholder^=\"Describe what\"]) [data-composer-placeholder]::after {\n  content:var(--yn-placeholder); color:var(--yn-muted); font:400 var(--dsh-content-font-size,14px)/1.5 var(--yn-ui);\n}\n.yn-desktop [data-composer-card] button[class*=\"_primary\"] {\n  border-radius:var(--yn-button-radius); background-color:var(--yn-accent); color:var(--yn-onAccent);\n}\n.yn-desktop [data-composer-card] button[class*=\"_primary\"]:disabled:not([data-sending]) {\n  background-color:var(--yn-bubble); color:var(--yn-muted);\n}\n.yn-desktop [data-message-bubble] {\n  background-color:var(--yn-bubble); color:var(--yn-ink); border:var(--yn-border);\n  border-radius:var(--yn-bubble-radius); corner-shape:round;\n}\n.yn-desktop [data-variant=\"think\"] {\n  background-color:var(--yn-sidebar); color:var(--yn-ink); border-inline-start:var(--yn-think-rule);\n  padding:4px 10px; border-radius:var(--yn-small-radius);\n}\n.yn-desktop [data-conversation-scroll] :is(.md-code-block,[data-code-wrap],pre:not([data-code-block-content] pre)) {\n  color:var(--yn-codeInk); background-color:var(--yn-code); border:var(--yn-code-rule);\n  border-radius:var(--yn-small-radius); corner-shape:round;\n}\n.yn-desktop [data-conversation-scroll] [data-code-block-content] {\n  color:var(--yn-codeInk); background-color:var(--yn-code);\n}\n.yn-desktop [data-conversation-scroll] [data-code-block-content] pre {\n  border:0; background:transparent;\n}\n.yn-desktop [data-conversation-scroll] pre code { background:transparent; }\n.yn-desktop .yn-heading {\n  display:inline-flex; align-items:center; color:var(--yn-ink); background:var(--yn-input); gap:.55em;\n  padding:.52em .76em; max-width:100%; border:var(--yn-border); border-radius:var(--yn-radius);\n  font:650 clamp(18px,2.1vw,29px)/1.35 var(--yn-display); text-wrap:balance; text-align:start;\n}\n.yn-desktop .yn-sign { flex:0 0 auto; display:inline-block; width:.82em; height:.82em; }\n.yn-desktop [class*=\"_fishHitbox\"]:has(.yn-heading) + span { display:none; }\n.yn-desktop [class*=\"_headline\"]:has(.yn-heading) { justify-content:flex-start; }\n.yn-desktop [class*=\"_root\"]:has(> [class*=\"_stack\"] .yn-heading) { justify-content:flex-start; }\n.yn-desktop [class*=\"_stack\"]:has(> [class*=\"_headline\"] .yn-heading) { width:fit-content; max-width:100%; }\n.yn-desktop [class*=\"_heroWorkspaceRow\"] { color:var(--yn-ink); }\n.yn-desktop [class*=\"_heroWorkspaceRow\"] button {\n  color:var(--yn-ink); background:var(--yn-input); border:1px solid var(--yn-line); border-radius:var(--yn-button-radius);\n}\n@container yn-chat (min-width: 650px) {\n  .yn-desktop [class*=\"_composerHero\"]:has(.yn-heading) {\n    width:var(--yn-home-width); max-width:calc(100% - 32px);\n    align-self:var(--yn-align); margin-inline:var(--yn-margin);\n  }\n  .yn-desktop:is([data-yn-dock=\"lower-left\"],[data-yn-dock=\"lower-right\"]) [data-conversation-scroll]:has([class*=\"_composerHero\"] .yn-heading) {\n    justify-content:flex-end; padding-bottom:clamp(14px,3vh,38px);\n  }\n}\n@container yn-chat (max-width: 649px) {\n  .yn-desktop [data-conversation-scroll]:has(.yn-heading) { justify-content:flex-end; }\n  .yn-desktop [class*=\"_composerHero\"]:has(.yn-heading) { max-width:var(--yn-home-narrow-width); padding-bottom:16px; }\n  .yn-desktop .yn-heading { font-size:19px; }\n}\n.yn-desktop[data-yn-preset=\"rain-glint\"] [data-content-phase=\"hero\"] [data-composer-card] {\n  background-color:color-mix(in srgb,var(--yn-input) 94%,transparent); backdrop-filter:blur(9px);\n}\n.yn-desktop[data-yn-preset=\"bauhaus-grid\"] { --yn-side-size:48px 48px; }\n.yn-desktop[data-yn-preset=\"rain-glint\"] .yn-sign { background:repeating-linear-gradient(112deg,transparent 0 3px,var(--yn-accent) 3px 5px,transparent 5px 8px); }\n.yn-desktop[data-yn-preset=\"booth-menu\"] .yn-sign { border:3px double var(--yn-accent); border-radius:50% 50% 2px 2px; }\n.yn-desktop[data-yn-preset=\"furin-washi\"] .yn-sign { border-radius:50% 50% 25% 25%; border:1.5px solid var(--yn-accent); border-bottom:4px solid var(--yn-second); }\n.yn-desktop[data-yn-preset=\"taisho-kasuri\"] .yn-sign { background:repeating-linear-gradient(135deg,var(--yn-accent) 0 3px,var(--yn-input) 3px 4px,var(--yn-second) 4px 7px); transform:scale(.76) rotate(45deg); }\n.yn-desktop[data-yn-preset=\"citypop-groove\"] .yn-sign { border-radius:50%; background:repeating-radial-gradient(circle,var(--yn-accent) 0 2px,var(--yn-input) 2px 3px,var(--yn-second) 3px 4px,var(--yn-input) 4px 6px); }\n.yn-desktop[data-yn-preset=\"detective-folio\"] .yn-sign { border:2px solid var(--yn-accent); border-radius:50%; width:.65em;height:.65em;box-shadow:3px 4px 0 -1px var(--yn-input),5px 6px 0 -2px var(--yn-accent); }\n.yn-desktop[data-yn-preset=\"island-weave\"] .yn-sign { border-radius:60% 12% 60% 12%; background:repeating-linear-gradient(45deg,#DABA78 0 2px,#527F6D 2px 3px); }\n.yn-desktop[data-yn-preset=\"pajama-quilt\"] .yn-sign { border-radius:50%; box-shadow:inset -5px -2px var(--yn-second); }\n.yn-desktop[data-yn-preset=\"bauhaus-grid\"] .yn-sign { background:linear-gradient(90deg,var(--yn-second) 48%,transparent 48% 55%,var(--yn-accent) 55%);border-block-end:4px solid #E7BA23; }\n.yn-desktop[data-yn-preset=\"pencil-notebook\"] .yn-sign { background:repeating-linear-gradient(140deg,transparent 0 3px,var(--yn-accent) 3px 4px,transparent 4px 6px);border-bottom:2px solid var(--yn-second); transform:rotate(-8deg); }\n@media(prefers-reduced-motion:reduce) { .yn-desktop [data-composer-card] { transition:none; } }\n\n\n.yn-desktop [data-conversation-content]:has(> .yn-v4-mask),\n.yn-desktop[data-yn-focus=\"true\"] [data-conversation-content] { background:var(--yn-canvas); }\n.yn-desktop .yn-v4-mask { position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:-1; }\n.yn-desktop .yn-v4-art { position:absolute;inset:0;background-image:var(--yn-image);background-size:cover;background-repeat:no-repeat; }\n.yn-desktop [data-composer-card],\n.yn-desktop[data-yn-preset=\"rain-glint\"] [data-content-phase=\"hero\"] [data-composer-card] {\n  background-color:color-mix(in srgb,var(--yn-input) var(--yn-glass,100%),transparent);\n}\n.yn-desktop[data-yn-focus=\"true\"] [data-composer-card] { backdrop-filter:none; }\n.yn-desktop[data-yn-dock$=\"left\"] { --yn-align:flex-start; --yn-margin:3.5% 0; }\n.yn-desktop[data-yn-dock$=\"right\"] { --yn-align:flex-end; --yn-margin:0 3.5%; }\n[data-shortcut-modal=\"settings\"]:has([data-yn-studio]) {\n  width:min(1060px, calc(100vw - 42px));\n  height:min(874px, calc(100vh - 2 * max(22px,var(--dsh-frame-overlay-top,22px))));\n}\n\n[data-yn-studio] { width:100%;min-width:0;container:ys / inline-size; }\n.ys {\n  --ink:var(--yn-ink,var(--dsw-alias-label-primary,#192e48));\n  --sub:var(--yn-muted,var(--dsw-alias-label-secondary,#596574));\n  --panel:var(--yn-input,var(--dsw-specific-input-major,#fff));\n  --tone:var(--yn-accent,var(--dsw-alias-brand-primary,#245bc0));\n  --on:var(--yn-onAccent,#fff);--edge:color-mix(in srgb,var(--ink) 15%,transparent);\n  --tint:color-mix(in srgb,var(--tone) 11%,transparent);\n  --soft:color-mix(in srgb,var(--ink) 4%,transparent);\n  font:14px/1.5 -apple-system,BlinkMacSystemFont,\"PingFang SC\",sans-serif;\n  color:var(--ink);padding:2px 0 14px;text-align:left;\n}\n.ys *,.ys *:before,.ys *:after { box-sizing:border-box; }\n.ys button,.ys label,.ys input,.ys select { font:inherit;color:inherit;letter-spacing:normal; }\n.ys button {\n  background:none;border:0;display:inline-flex;gap:6px;align-items:center;justify-content:center;\n  margin:0;padding:0;cursor:pointer;text-align:inherit;white-space:nowrap;transition:background-color .16s,color .16s;\n}\n.ys button:focus-visible,.ys input:focus-visible,.ys select:focus-visible { outline:2px solid var(--tone);outline-offset:2px; }\n.ys button:disabled { opacity:.45;cursor:default; }\n.ys svg { flex-shrink:0;display:inline-block; }\n.ys small { color:var(--sub);font-size:12px;display:block;line-height:1.6; }\n.ys strong { font-weight:600; }\n.ys .ys-head,.ys .ys-bar,.ys .ys-help,.ys .ys-meta,.ys .ys-title,.ys .ys-switch { display:flex;align-items:center;justify-content:space-between;gap:12px; }\n.ys .ys-head { margin:0 0 13px; }\n.ys .ys-title { justify-content:flex-start;gap:10px; }\n.ys .ys-title h2 { font:700 24px/1.4 -apple-system,BlinkMacSystemFont,\"PingFang SC\",sans-serif;letter-spacing:.02em;margin:0;color:inherit; }\n.ys-title span { color:var(--sub);font-size:11px; }\n.ys-kicker { display:flex;align-items:center;gap:6px;font:650 10px/1.5 -apple-system,sans-serif;letter-spacing:.23em;color:var(--tone);margin-bottom:4px; }\n.ys-kicker i { width:13px;height:6px;display:inline-block;border-block:1.6px solid;transform:skewX(-28deg); }\n.ys .ys-pill,.ys .ys-plain { border-radius:9px;min-height:32px;padding:5px 10px;font-size:12px; }\n.ys .ys-pill { border:1px solid var(--edge); }\n.ys .ys-plain { color:var(--sub); }\n.ys .ys-pill:hover:not(:disabled),.ys .ys-plain:hover:not(:disabled) { background:var(--tint);color:var(--tone); }\n.ys-nav { display:flex;gap:26px;border-bottom:1px solid var(--edge);margin-bottom:16px; }\n.ys-nav button { color:var(--sub);padding:5px 0 11px;font-size:13px;position:relative; }\n.ys-nav button[aria-pressed=true],.ys-nav button:hover:not(:disabled) { color:var(--tone); }\n.ys-nav button[aria-pressed=true] { font-weight:650; }\n.ys-nav button[aria-pressed=true]:after { content:\"\";height:2px;background:currentColor;position:absolute;bottom:-1px;inset-inline:0; }\n.ys .ys-note:has(span:empty) { display:none; }\n.ys .ys-note:has(span:not(:empty)) { position:sticky;top:5px;z-index:9;height:0;display:flex;justify-content:center;color:var(--on);font-size:12px; }\n.ys .ys-note:has(span:not(:empty)) span { align-self:flex-start;background:var(--tone);box-shadow:0 2px 15px #0003;border-radius:8px;padding:7px 15px; }\n.ys-demo,.ys-original { border-radius:16px;position:relative;overflow:hidden;isolation:isolate; }\n.ys-demo { background:var(--yn-canvas);color:var(--yn-ink);aspect-ratio:2.72;min-height:194px; }\n.ys-demo:after { content:\"\";border:1px solid #80808036;position:absolute;inset:0;border-radius:inherit;pointer-events:none; }\n.ys-demo.ys-large { aspect-ratio:2.05;touch-action:none;cursor:grab;user-select:none; }\n.ys-large:active {cursor:grabbing;}\n.ys-paper,.ys-wall { position:absolute;inset:0;pointer-events:none; }\n.ys-paper { overflow:hidden; }\n.ys-wall { background-repeat:no-repeat;background-size:cover; }\n.ys-focused { position:absolute;bottom:12px;right:14px;font-size:11px;color:var(--yn-muted); }\n.ys-scene { position:absolute;display:flex;top:14px;z-index:2;gap:2px;background:#101827b8;color:#fff;border:1px solid #ffffff35;border-radius:10px;padding:3px; }\n.ys-demo[data-side=left] .ys-scene { left:16px; }\n.ys-demo[data-side=right] .ys-scene { right:16px; }\n.ys-scene button { font-size:11px;border-radius:7px;padding:4px 12px;line-height:16px; }\n.ys-scene button[aria-pressed=true] { color:#182337;background:#fff;font-weight:650; }\n.ys-example { width:46%;position:absolute;display:grid;gap:12px;bottom:16%;pointer-events:none; }\n.ys-demo[data-side=left] .ys-example { left:5%; }\n.ys-demo[data-side=right] .ys-example { right:5%; }\n.ys-demo[data-low=true] .ys-example { bottom:7%; }\n.ys-hello,.ys-composer,.ys-q,.ys-a {\n  font-size:12px;line-height:1.45;padding:8px 12px;color:var(--yn-ink);background:var(--yn-input);\n  border:var(--yn-border);border-radius:var(--yn-radius);width:fit-content;max-width:100%;\n}\n.ys .ys-hello { font-family:var(--yn-display);font-weight:650;font-size:clamp(14px,2.45cqw,21px);padding:5px 10px; }\n.ys .ys-composer { position:relative;box-shadow:var(--yn-shadow);display:flex;width:100%;gap:6px;align-items:center;justify-content:space-between;font-size:12px;min-height:56px;color:var(--yn-ink);background:color-mix(in srgb,var(--yn-input) var(--ys-glass),transparent); }\n.ys-composer span { color:var(--yn-muted); }\n.ys-composer i { background:var(--yn-accent);color:var(--yn-onAccent);display:grid;place-items:center;width:25px;height:25px;flex:none;border-radius:var(--yn-button-radius); }\n.ys .ys-composer:before,.ys .ys-mini:before {content:\"\";position:absolute;inset:0;border-radius:inherit;background:var(--yn-trim);pointer-events:none; }\n.ys-demo[data-scene=thread] .ys-example { left:16%;width:68%;bottom:8%;gap:7px; }\n.ys .ys-q { background:var(--yn-bubble);justify-self:end;border-radius:var(--yn-bubble-radius); }\n.ys .ys-a { background:transparent;border:0;padding:2px 0 5px; }\n.ys .ys-original { padding:25px 24px;display:flex;align-items:center;gap:16px;background:var(--soft);border:1px solid var(--edge); }\n.ys-original>svg { width:28px;height:28px; }\n.ys-original strong { font-size:17px; }\n.ys .ys-bar,.ys .ys-help { margin:16px 0 12px;flex-wrap:wrap;gap:5px; }\n.ys .ys-help { font-size:12px;color:var(--sub); }\n.ys-filters { display:flex;gap:4px; }\n.ys-filters button { border-radius:8px;color:var(--sub);font-size:12px;font-weight:550;padding:6px 12px; }\n.ys-filters button:hover { background:var(--soft); }\n.ys-filters button[aria-pressed=true] { color:var(--on);background:var(--tone); }\n.ys .ys-cards { display:grid;list-style:none;grid-template-columns:repeat(2,minmax(0,1fr));padding:0;margin:0;gap:16px; }\n.ys .ys-cards>li { position:relative;margin:0;min-width:0;padding:0; }\n.ys .ys-card { width:100%;display:block;background:var(--soft);border:1px solid var(--edge);border-radius:13px;text-align:start;overflow:hidden; }\n.ys .ys-card[aria-pressed=true] { border-color:var(--tone);box-shadow:0 0 0 1px var(--tone);background:var(--tint); }\n.ys .ys-img { aspect-ratio:16/9;display:block;position:relative;overflow:hidden; }\n.ys-img img { width:100%;height:100%;position:absolute;inset:0;object-fit:cover;transition:transform .45s; }\n.ys .ys-meta { font-size:14px;padding:11px 14px; }\n.ys-meta svg { color:var(--sub); }\n.ys .ys-in,.ys .ys-heart { display:flex;align-items:center;justify-content:center;position:absolute;top:10px; }\n.ys .ys-in { gap:3px;left:10px;background:var(--tone);color:var(--on);font-weight:650;font-size:11px;border-radius:8px;padding:4px 8px;box-shadow:0 1px 5px #0003; }\n.ys-in svg { width:13px;height:13px; }\n.ys .ys-heart { width:30px;height:30px;right:10px;background:#141d2db0;color:white;border:1px solid #ffffff45;border-radius:50%; }\n.ys .ys-heart:hover { background:#131c2d; }\n.ys .ys-heart[aria-pressed=true] { background:#fff;color:#cc435a; }\n.ys .ys-heart[aria-pressed=true] svg { fill:currentColor; }\n.ys .ys-mini { display:flex;justify-content:space-between;align-items:center;width:47%;height:clamp(26px,4.5cqw,36px);padding:0 9px;bottom:8%;position:absolute;border:var(--yn-border);border-radius:var(--yn-radius);box-shadow:var(--yn-shadow);background:var(--yn-input); }\n.ys-mini[data-side=left] { left:5%; }\n.ys-mini[data-side=right] { right:5%; }\n.ys-mini i { width:57%;height:3px;background:var(--yn-muted);opacity:.74; }\n.ys-mini b { width:12px;height:12px;background:var(--yn-accent);border-radius:var(--yn-button-radius); }\n.ys-empty,.ys-foot { text-align:center;font-size:12px;color:var(--sub);padding:20px 0 6px; }\n.ys-empty { display:grid;gap:9px;justify-items:center;padding:25px; }\n.ys .ys-box { padding:18px;border-radius:14px;background:var(--soft);border:1px solid var(--edge); }\n.ys .ys-box+.ys-box { margin-top:12px; }\n.ys .ys-switch { width:100%;white-space:normal;text-align:start;font-size:14px; }\n.ys-switch i { border-radius:22px;min-width:36px;padding:3px;background:color-mix(in srgb,var(--sub) 50%,transparent); }\n.ys-switch i:after { content:\"\";display:block;width:16px;height:16px;border-radius:50%;background:white; }\n.ys-switch[aria-pressed=true] i { background:var(--tone); }\n.ys-switch[aria-pressed=true] i:after { transform:translateX(14px);background:var(--on); }\n.ys-controls { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px 32px; }\n.ys-switch+.ys-controls { margin-top:15px;padding-top:15px;border-top:1px solid var(--edge); }\n.ys .ys-range { display:grid;grid-template-columns:1fr auto;align-items:center;font-size:13px;gap:3px; }\n.ys-range output { color:var(--tone);font-size:12px;font-variant-numeric:tabular-nums; }\n.ys-range input[type=range] { grid-column:1/-1;width:100%;cursor:pointer;appearance:none;margin:0;height:20px;padding:0;border:0;background:transparent; }\n.ys-range input::-webkit-slider-runnable-track { height:4px;border-radius:8px;background:linear-gradient(90deg,var(--tone) var(--fill),var(--edge) var(--fill)); }\n.ys-range input::-webkit-slider-thumb { appearance:none;width:14px;height:14px;margin-top:-5px;border:2px solid var(--panel);border-radius:50%;background:var(--tone);box-shadow:0 0 0 1px var(--edge); }\n.ys .ys-select { display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px; }\n.ys select,.ys input[type=time] { font-size:13px;background:var(--panel);border:1px solid var(--edge);border-radius:8px;padding:7px 10px;cursor:pointer;max-width:100%;min-width:0; }\n.ys .ys-auto { margin-top:16px; }\n.ys-modes { display:flex;padding:3px;gap:3px;border-radius:10px;background:var(--soft); }\n.ys-modes button { flex:1;padding:7px;font-size:13px; }\n.ys-modes button[aria-pressed=true] { border-radius:8px;background:var(--panel);box-shadow:0 1px 5px #0001;color:var(--tone);font-weight:600; }\n.ys-auto p { font-size:13px;color:var(--sub);margin:14px 0; }\n.ys-time { display:grid;grid-template-columns:115px 1fr 34px;gap:12px;padding:6px 0; }\n@media(hover:hover) and (prefers-reduced-motion:no-preference) {\n  .ys-card:hover img { transform:scale(1.035); }\n  .ys .ys-card:hover { border-color:var(--tone); }\n}\n@container ys (max-width:620px) {\n  .ys-demo { aspect-ratio:2; }\n  .ys-example { width:48%;gap:6px;bottom:12%; }\n  .ys .ys-composer { padding:7px;min-height:42px;font-size:11px; }\n  .ys .ys-cards { gap:12px; }\n  .ys-controls { gap:12px 20px; }\n}\n@container ys (width < 560px) {\n  .ys .ys-cards,.ys-controls { grid-template-columns:minmax(0,1fr); }\n  .ys-nav { gap:18px; }\n  .ys-filters button { padding:5px 8px; }\n  .ys .ys-bar .ys-plain { padding:4px 6px; }\n  .ys .ys-title h2 { font-size:20px; }\n  .ys .ys-title { gap:6px; }\n  .ys .ys-meta { padding:10px 13px; }\n  .ys-demo,.ys-demo.ys-large { aspect-ratio:1.65;min-height:210px; }\n  .ys-time { grid-template-columns:100px 1fr 28px;gap:6px; }\n  .ys .ys-box { padding:12px; }\n  .ys-example { gap:8px;bottom:8%;width:58%; }\n  .ys-scene { top:10px; }\n  .ys .ys-hello { font-size:13px; }\n  .ys-demo[data-scene=thread] .ys-example { left:5%;width:90%;gap:5px; }\n}\n@container ys (width < 405px) {\n  .ys-nav { justify-content:space-between;gap:3px; }\n  .ys-nav button { font-size:12px;gap:4px; }\n  .ys-nav button svg,.ys .ys-plain svg,.ys .ys-title span { display:none; }\n  .ys .ys-box { padding:10px; }\n  .ys .ys-plain { padding:4px 2px; }\n  .ys-filters {gap:0;}\n  .ys-filters button {padding:5px 6px;}\n  .ys .ys-title h2 {font-size:18px;}\n  .ys-time { grid-template-columns:90px 1fr 24px;gap:4px; }\n  .ys input[type=time],.ys select {padding:6px 4px;}\n  .ys-modes button { font-size:12px;padding:6px 4px; }\n}\n.ys .ys-demo { width:100%;min-width:0;max-width:100%; }\n.ys-tools { display:flex;align-items:center;gap:6px; }\n.ys .ys-tools .ys-plain[aria-pressed=true] { background:var(--tint);color:var(--tone); }\n.ys-meta small { margin-top:3px;font-size:11px;letter-spacing:.03em; }\n.ys-side>.ys-demo+.ys-box,.ys-side>.ys-original+.ys-box { margin-top:14px; }\n.ys-side>.ys-demo { aspect-ratio:1.66; }\n.ys-side .ys-example { width:48%;bottom:10%;gap:7px; }\n.ys-side .ys-hello { font-size:14px; }\n.ys-side .ys-composer { min-height:43px;font-size:11px;padding:7px 9px; }\n.ys-side .ys-demo[data-scene=thread] .ys-example { width:84%;left:8%; }\n.ys .ys-help { margin:9px 0; }\n.ys-layout .ys-box { padding:15px; }\n.ys-layout .ys-controls { grid-template-columns:1fr;gap:8px; }\n.ys-layout .ys-auto p { margin:12px 0; }\n.ys-layout .ys-time { grid-template-columns:96px minmax(0,1fr) 22px;gap:6px; }\n.ys-layout .ys-time button { padding-inline:3px; }\n.ys-layout .ys-time input,.ys-layout .ys-time select { padding-inline:5px; }\n@container ys (min-width:700px) {\n  .ys-layout { display:grid;grid-template-columns:minmax(0,1fr) minmax(295px,39%);align-items:start;gap:20px; }\n  .ys-layout .ys-side { min-width:0;position:sticky;top:0; }\n  .ys .ys-layout .ys-auto { margin-top:0; }\n}\n@container ys (width < 700px) {\n  .ys-layout .ys-tuning { margin-top:12px; }\n  .ys-layout .ys-tuning .ys-controls { grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 18px; }\n  .ys-layout .ys-tuning .ys-select { flex-wrap:wrap; }\n}\n@container ys (width < 445px) {\n  .ys-layout .ys-tuning .ys-controls { grid-template-columns:1fr; }\n  .ys .ys-head { flex-wrap:wrap;gap:5px; }\n  .ys .ys-tools .ys-pill { padding:4px 6px; }\n  .ys .ys-tools .ys-pill svg { display:none; }\n}\n.ys .ys-op-still { position:relative;isolation:isolate;overflow:hidden;border-radius:14px;aspect-ratio:16/9;background:var(--soft); }\n.ys .ys-op-still img { display:block;width:100%;height:100%;object-fit:cover; }\n.ys .ys-replay { position:absolute;bottom:14px;left:16px;border-radius:24px;color:white;background:#101827dc;border:1px solid #ffffff54;box-shadow:0 3px 12px #0002;padding:8px 16px;font-size:13px; }\n.ys .ys-replay:hover { background:#0c1527; }\n.ys .ys-replay svg { fill:currentColor;width:14px; }\n.ys .ys-op-caption { display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:12px 0; }\n.ys .ys-op-time { margin:16px 0;padding:16px 0;border-block:1px solid var(--edge); }\n.ys .ys-op-time .ys-modes { margin-top:8px; }\n@container ys (width < 560px) {\n  .ys .ys-nav { gap:8px;justify-content:space-between; }\n  .ys .ys-nav button { font-size:12px; }\n  .ys .ys-nav button svg { display:none; }\n}\n@container ys (width < 340px) { .ys .ys-nav {display:grid;grid-template-columns:1fr 1fr;} }\n\n/* A short title sequence in the desktop content window. */\n.yn-opening {\n  position:fixed!important;inset:0!important;margin:0!important;padding:0!important;\n  border:none!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;\n  overflow:hidden!important;isolation:isolate;z-index:2147483600;pointer-events:auto;cursor:pointer;\n  user-select:none;-webkit-app-region:no-drag;touch-action:none;\n  background:var(--yo-base);color:var(--yo-text);direction:ltr;\n  animation:yo-finish var(--yo-run) ease both;\n}\n.yn-opening::backdrop{background:transparent;pointer-events:none}\n.yn-opening * { pointer-events:none;box-sizing:border-box; }\n.yn-opening .yo-stage,.yn-opening .yo-frame,.yn-opening .yo-shade,.yn-opening .yo-air { position:absolute;inset:0;overflow:hidden; }\n.yn-opening .yo-stage { background:var(--yo-base); }\n.yn-opening .yo-frame { container-type:size; }\n.yn-opening[data-center=true] .yo-frame { left:21%;mask-image:linear-gradient(90deg,transparent,#000 32%); }\n.yn-opening .yo-camera {\n  position:absolute;width:max(100cqw,177.77778cqh);height:max(100cqh,56.25cqw);\n  left:var(--yo-x);top:var(--yo-y);translate:calc(-1 * var(--yo-x)) calc(-1 * var(--yo-y));\n  transform-origin:var(--yo-x) var(--yo-y);\n  animation:yo-camera var(--yo-run) cubic-bezier(.22,.62,.23,1) both;\n}\n.yn-opening img.yo-art { display:block;position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none;object-fit:cover; }\n.yn-opening .yo-shade {\n  --direction:90deg;\n  background:linear-gradient(var(--direction),color-mix(in srgb,var(--yo-base) 91%,transparent),color-mix(in srgb,var(--yo-base) 76%,transparent) 24%,transparent 59%);\n}\n.yn-opening[data-copy=right] .yo-shade { --direction:270deg; }\n.yn-opening .yo-spark { position:absolute;left:var(--yo-glintX);top:var(--yo-glintY);width:8%;aspect-ratio:1;translate:-50% -50%;\n  animation:yo-flash var(--yo-run) linear both; }\n.yn-opening .yo-ray { position:absolute;inset:0;display:block;background:white;clip-path:polygon(50% 0,54% 43%,100% 50%,54% 55%,50% 100%,46% 55%,0 50%,46% 43%); }\n.yn-opening .yo-ray+.yo-ray { transform:rotate(45deg) scale(.45); }\n.yn-opening .yo-copy {\n  position:absolute;left:8.5%;top:50%;transform:translateY(-49%);text-align:left;\n  width:max-content;max-width:43vw;text-shadow:0 1px 16px var(--yo-base);\n}\n.yn-opening[data-copy=right] .yo-copy{left:auto;right:7.8%}\n.yn-opening .yo-byline { display:flex;align-items:center;gap:1.2vw;font:650 clamp(11px,1.12vw,22px)/1.3 -apple-system,BlinkMacSystemFont,sans-serif;\n  letter-spacing:.34em;color:var(--yo-accent);white-space:pre; }\n.yn-opening .yo-roman { animation:yo-roman var(--yo-run) ease both; }\n.yn-opening .yo-pins { display:grid;gap:.29em;width:2.26em;transform:rotate(-14deg); }\n.yn-opening .yo-pin { display:block;height:.24em;background:var(--yo-accent);border-radius:.3em;animation:yo-pin var(--yo-run) ease both; }\n.yn-opening .yo-pin+.yo-pin { width:87%;background:var(--yo-second);animation-delay:calc(var(--yo-run)*.032); }\n.yn-opening .yo-name { font:700 min(6.1vw,12vh)/1.18 \"Songti SC\",\"Hiragino Mincho ProN\",\"STSong\",serif;letter-spacing:.075em;\n  margin:.27em 0 .04em -.02em;white-space:nowrap;color:var(--yo-text); }\n.yn-opening .yo-letter { display:inline-block;animation:yo-ink var(--yo-run) cubic-bezier(.22,.79,.22,1) calc(var(--nth)*var(--yo-run)*.032) both; }\n.yn-opening .yo-flourish { width:min(32.5vw,64vh);color:var(--yo-accent); }\n.yn-opening .yo-flourish svg { display:block;width:100%;height:auto;overflow:visible; }\n\n.yn-opening .yo-greeting { margin-top:.65em;letter-spacing:.09em;font:500 clamp(15px,1.62vw,36px)/1.6 \"PingFang SC\",sans-serif;\n  color:var(--yo-text);animation:yo-greet var(--yo-run) ease both;text-wrap:balance; }\n.yn-opening .yo-skip { position:absolute;bottom:4%;left:8.5%;font:500 clamp(11px,1vw,14px)/1.5 -apple-system,\"PingFang SC\",sans-serif;letter-spacing:.1em;opacity:.7;text-shadow:0 1px 10px var(--yo-base); }\n.yn-opening[data-copy=right] .yo-skip { left:auto;right:7.8%; }\n.yn-opening .yo-bit { position:absolute;display:block;left:var(--px);top:var(--py);width:var(--sz);aspect-ratio:1;border-radius:50%;\n  background:var(--yo-shine);box-shadow:0 0 12px 2px var(--yo-shine);opacity:0;\n  animation:yo-drift calc(var(--yo-run)*.68) ease-in-out calc(var(--yo-run)*var(--wait)) both; }\n.yn-opening .yo-bit:nth-child(even){width:calc(var(--sz)*.53);background:#fff;}\n.yn-opening[data-scene=rain] .yo-bit { width:1px;height:6vh;background:linear-gradient(transparent,#deefff);border-radius:0;box-shadow:none;animation-name:yo-rain; }\n.yn-opening[data-scene=glass] .yo-bit,.yn-opening[data-scene=sea] .yo-bit { width:calc(var(--sz)*2.6);border:1px solid #ffffffcd;background:radial-gradient(circle at 25% 25%,#fff 0 4%,transparent 12% 68%,#ffffff9c);box-shadow:0 0 6px #bcecff8a; }\n.yn-opening[data-scene=maple] .yo-bit { width:calc(var(--sz)*3);clip-path:polygon(51% 0,61% 35%,90% 21%,80% 52%,100% 52%,59% 76%,46% 100%,49% 77%,0 59%,26% 53%,7% 20%,41% 37%);background:#bd4021;animation-name:yo-fall; }\n.yn-opening[data-scene=vinyl] .yo-bit:not(:empty) {color:#ffe3d2;font:500 3.5vh/1 Georgia;background:none;box-shadow:none;}\n.yn-opening[data-scene=primary] .yo-bit { border-radius:0;box-shadow:none;width:2.4vmin;background:#b52e19; }\n.yn-opening[data-scene=primary] .yo-bit:nth-child(even){background:#f6c52a;border-radius:50%;}\n.yn-opening[data-scene=primary] .yo-bit:nth-child(3n){background:#204f9f;clip-path:polygon(50% 0,100% 100%,0 100%);}\n.yn-opening[data-scene=paper] .yo-bit,.yn-opening[data-scene=night] .yo-bit {width:calc(var(--sz)*1.9);background:var(--yo-shine);clip-path:polygon(50% 0,65% 36%,100% 50%,65% 61%,50% 100%,37% 63%,0 50%,37% 36%)}\n/* Keep the full-window layers on the compositor. Curtains open independently,\n   while the paired translations crop the final frame without a moving mask. */\n.yn-opening .yo-pane {position:absolute;inset:0;overflow:hidden;contain:paint}\n.yn-opening .yo-camera {will-change:transform;backface-visibility:hidden}\n.yn-opening .yo-stage {isolation:isolate}\n.yn-opening .yo-covers {position:absolute;inset:0;overflow:hidden;display:flex}\n.yn-opening .yo-covers>div {\n  position:absolute;top:0;bottom:0;width:50.2%;background-color:var(--yo-base);\n  background-image:radial-gradient(ellipse 77% 68% at var(--edge) 48%,color-mix(in srgb,var(--yo-accent) 14%,transparent),transparent),\n    linear-gradient(115deg,transparent,color-mix(in srgb,var(--yo-second) 3%,transparent) 62%,transparent);\n  animation:yo-curtain var(--yo-run) linear both;\n}\n.yn-opening .yo-west {--edge:100%;--out:-101%;left:0}\n.yn-opening .yo-east {--edge:0%;--out:101%;right:0}\n.yn-opening .yo-covers>div:after {content:\"\";position:absolute;top:0;bottom:0;left:var(--edge);width:3px;background:var(--yo-accent);\n  transform:translateX(-50%);box-shadow:0 0 24px var(--yo-accent);animation:yo-filigree var(--yo-run) linear both;}\n.yn-opening .yo-seal {position:absolute;width:clamp(122px,24vmin,275px);aspect-ratio:1;left:50%;top:47%;translate:-50% -50%;\n  animation:yo-seal var(--yo-run) linear both;color:var(--yo-accent)}\n.yn-opening .yo-dial {position:absolute;inset:0}\n.yn-opening .yo-orbit {position:absolute;inset:0;animation:yo-spin var(--yo-run) linear both}\n.yn-opening .yo-emblem {position:absolute;inset:21%;animation:yo-breathe var(--yo-run) ease-out both}\n.yn-opening .yo-star {fill:currentColor}\n.yn-opening .yo-seal svg,.yn-opening .yo-sign svg {display:block;width:100%;height:100%;overflow:visible}\n.yn-opening .yo-sceneTitle {position:absolute;top:110%;width:220%;left:-60%;text-align:center;font:600 clamp(16px,2.25vmin,29px)/1.4 \"Songti SC\",\"Hiragino Mincho ProN\",serif;color:var(--yo-text);letter-spacing:.45em;padding-left:.45em;\n  animation:yo-caption var(--yo-run) ease both}\n.yn-opening .yo-line {position:absolute;top:50%;width:min(102%,18vw);height:1px;\n  background:linear-gradient(90deg,transparent,currentColor);animation:yo-line var(--yo-run) ease both;transform-origin:right center}\n.yn-opening .yo-line:after{content:\"\";width:7px;height:7px;background:currentColor;position:absolute;right:0;top:-3px;transform:rotate(45deg)}\n.yn-opening .yo-line.a {right:106%}\n.yn-opening .yo-line.b {left:106%;rotate:180deg}\n.yn-opening .yo-flourish {position:relative}\n.yn-opening .yo-stroke {overflow:hidden;position:relative;width:87%;animation:yo-write var(--yo-run) ease both;}\n.yn-opening .yo-stroke>svg {animation:yo-draw var(--yo-run) ease both;}\n.yn-opening .yo-stroke>svg path {stroke-dasharray:none;stroke-dashoffset:0;animation:none}\n.yn-opening .yo-sign {position:absolute;right:1%;top:50%;width:12%;aspect-ratio:1;translate:0 -50%;animation:yo-stamp var(--yo-run) ease both}\n.yn-opening .yo-sign svg {stroke-width:4}\n.yn-opening .yo-radiance {position:absolute;left:var(--yo-glintX);top:var(--yo-glintY);width:6.8%;aspect-ratio:1;translate:-50% -50%}\n.yn-opening .yo-wave,.yn-opening .yo-halo {position:absolute;inset:0;border:1px solid var(--yo-shine);border-radius:50%;animation:yo-echo var(--yo-run) ease-out both}\n.yn-opening .yo-wave+.yo-wave {animation-delay:calc(var(--yo-run)*.043)}\n.yn-opening .yo-halo {inset:auto;aspect-ratio:1;width:10.6%;left:33.8%;top:42.4%;\n  border:2px solid #f4cf82;border-top-color:transparent;border-right-color:#ffffffa1;box-shadow:0 0 10px #f4c47555;\n  animation:yo-lensring var(--yo-run) ease both}\n.yn-opening .yo-reflection {position:absolute;width:10.6%;aspect-ratio:1;left:33.8%;top:42.4%;border-radius:50%;overflow:hidden}\n.yn-opening .yo-sheen {position:absolute;inset:-20%;background:linear-gradient(116deg,transparent 34%,#fff1 36%,#fff8 40%,transparent 44%,#fff3 47%,#ffffcf80 49%,transparent 56%);animation:yo-lens var(--yo-run) ease-in-out both}\n.yn-opening .yo-glow {position:absolute;translate:-50% -50%;width:20%;aspect-ratio:1;background:radial-gradient(closest-side,#fffbc4c2,#ffc56655 26%,transparent 92%);animation:yo-glow var(--yo-run) ease both}\n.yn-opening .yo-glow .yo-ray {inset:34%}\n.yn-opening[data-scene=night] .yo-glow,.yn-opening[data-scene=lens] .yo-glow,.yn-opening[data-scene=lantern] .yo-glow {width:34%}\n.yn-opening[data-scene=paper] .yo-glow,.yn-opening[data-scene=sea] .yo-glow,.yn-opening[data-scene=glass] .yo-glow {background:radial-gradient(closest-side,#fff9,#fffeea55 36%,transparent 90%)}\n.yn-opening .yo-camera .yo-spark {filter:none;background:radial-gradient(closest-side,#fff,#ffe8ac66 24%,transparent 85%)}\n.yn-opening .yo-skip {animation:yo-skip var(--yo-run) ease both}\n.yn-opening .yo-copy,.yn-opening .yo-shade,.yn-opening .yo-air {animation:yo-clear var(--yo-run) ease both}\n.yn-opening.yo-docking {background:transparent}\n.yn-opening.yo-docking .yo-pane {animation:yo-inset var(--yo-run) linear both}\n.yn-opening.yo-docking .yo-stage {animation:yo-counter var(--yo-run) linear both}\n@keyframes yo-finish {0%,91%{opacity:1}100%{opacity:0}}\n@keyframes yo-skip {0%,3%{opacity:0}13%,78%{opacity:.68}90%,100%{opacity:0}}\n@keyframes yo-curtain {\n  0%,14%{transform:translate3d(0,0,0);animation-timing-function:cubic-bezier(.63,0,.23,1)}\n  33%,100%{transform:translate3d(var(--out),0,0)}\n}\n@keyframes yo-seal {\n  0%{transform:scale(.82);opacity:.42;animation-timing-function:cubic-bezier(.15,.71,.2,1)}\n  11%{transform:scale(1);opacity:1}\n  15%{transform:scale(1.03);opacity:1;animation-timing-function:ease-in}\n  23%,100%{transform:scale(1.48);opacity:0}\n}\n@keyframes yo-spin{0%{transform:rotate(-110deg)}21%,100%{transform:rotate(48deg)}}\n@keyframes yo-breathe{0%{transform:translateY(6%) rotate(-14deg) scale(.76)}10%{transform:translateY(-2%) rotate(5deg) scale(1.06)}15%,100%{transform:none}}\n@keyframes yo-filigree{0%,14%{opacity:0}19%,24%{opacity:.98}33%,100%{opacity:0}}\n@keyframes yo-line{0%{transform:scaleX(.08);opacity:0}10%,16%{transform:scaleX(1);opacity:.8}21%,100%{transform:scaleX(.35);opacity:0}}\n@keyframes yo-caption{0%,1%{opacity:0;transform:translateY(.6em)}8%,16%{opacity:1;transform:none}20%,100%{opacity:0}}\n@keyframes yo-camera {\n  0%,14%{transform:translate3d(0,0,0) scale(1.24);animation-timing-function:cubic-bezier(.18,.6,.32,.95)}\n  69%{transform:translate3d(0,0,0) scale(1.016);animation-timing-function:cubic-bezier(.42,0,.23,1)}\n  96%,100%{transform:translate3d(var(--yo-dx,0),var(--yo-dy,0),0) scale(var(--yo-end,1))}\n}\n@keyframes yo-inset {\n  0%,69%{transform:translate3d(0,0,0);animation-timing-function:cubic-bezier(.42,0,.23,1)}\n  96%,100%{transform:translate3d(var(--yo-rail),var(--yo-top),0)}\n}\n@keyframes yo-counter {\n  0%,69%{transform:translate3d(0,0,0);animation-timing-function:cubic-bezier(.42,0,.23,1)}\n  96%,100%{transform:translate3d(calc(-1 * var(--yo-rail)),calc(-1 * var(--yo-top)),0)}\n}\n@keyframes yo-clear {0%,71%{opacity:1}85%,100%{opacity:0}}\n@keyframes yo-roman {0%,25%{opacity:0;transform:translateX(-1em)}39%,100%{opacity:1;transform:none}}\n@keyframes yo-pin {0%,24%{opacity:0;transform:translateX(-2.4em) scaleX(.2)}34%,100%{opacity:1;transform:none}}\n@keyframes yo-ink {0%,26%{opacity:0;transform:translateY(.35em) rotate(2deg)}38%,100%{opacity:1;transform:none}}\n@keyframes yo-write {0%,36%{transform:translateX(-101%)}54%,100%{transform:none}}\n@keyframes yo-draw {0%,36%{transform:translateX(101%)}54%,100%{transform:none}}\n@keyframes yo-stamp {0%,48%{opacity:0;transform:scale(1.76) rotate(-20deg)}55%{opacity:1;transform:scale(.89) rotate(6deg)}59%,100%{opacity:1;transform:none}}\n@keyframes yo-greet {0%,42%{opacity:0;transform:translateY(.8em)}53%,100%{opacity:1;transform:none}}\n@keyframes yo-lens {0%,24%{transform:translate3d(-96%,0,0)}43%,100%{transform:translate3d(96%,0,0)}}\n@keyframes yo-lensring {0%,20%{opacity:0;transform:rotate(-124deg) scale(.87)}34%{opacity:.86;transform:rotate(32deg) scale(1.07)}49%,100%{opacity:0;transform:rotate(150deg) scale(1.23)}}\n@keyframes yo-echo {0%,31%{opacity:0;transform:scale(.06)}36%{opacity:.68}50%,100%{opacity:0;transform:scale(1.4)}}\n@keyframes yo-glow {0%,22%{opacity:0;transform:scale(.5)}33%{opacity:.48;transform:scale(.93)}46%{opacity:.18;transform:scale(.8)}62%{opacity:.78;transform:scale(1.14)}78%,100%{opacity:0;transform:scale(.84)}}\n@keyframes yo-flash {0%,27%{opacity:0;transform:scale(.04) rotate(-20deg)}35%{opacity:1;transform:scale(.93) rotate(12deg)}43%{opacity:.48;transform:scale(.42) rotate(26deg)}50%,100%{opacity:0;transform:scale(.05) rotate(54deg)}}\n@keyframes yo-drift {0%{opacity:0;transform:scale(.45) translateY(7vh)}38%{opacity:.82}100%{opacity:0;transform:translate(var(--wind),-13vh) scale(1.15) rotate(42deg)}}\n@keyframes yo-fall {0%{opacity:0;transform:translateY(-18vh) rotate(-46deg)}38%{opacity:.8}100%{opacity:0;transform:translate(7vw,28vh) rotate(189deg)}}\n@keyframes yo-rain {0%{opacity:0;transform:translate(6vh,-25vh) rotate(14deg)}25%,70%{opacity:.55}100%{opacity:0;transform:translate(-12vh,48vh) rotate(14deg)}}\n@media(max-aspect-ratio:6/5) {\n  .yn-opening .yo-frame,.yn-opening[data-center=true] .yo-frame{inset:0 0 17%;mask-image:none}\n  .yn-opening .yo-shade{background:linear-gradient(0deg,var(--yo-base) 17%,color-mix(in srgb,var(--yo-base) 82%,transparent) 26%,transparent 58%);}\n  .yn-opening .yo-copy,.yn-opening[data-copy=right] .yo-copy {left:7%;right:auto;top:auto;bottom:8.5%;transform:none;max-width:88%}\n  .yn-opening .yo-name{font-size:min(9vw,8.4vh);}\n  .yn-opening .yo-flourish{width:min(48vw,45vh)}\n  .yn-opening .yo-greeting{font-size:clamp(14px,2.8vw,24px)}\n  .yn-opening .yo-skip,.yn-opening[data-copy=right] .yo-skip{left:auto;bottom:3%;right:5%;}\n}\n@media(prefers-reduced-motion:reduce){\n  .yn-opening *{animation:none!important}\n  .yn-opening :is(.yo-covers,.yo-seal,.yo-spark,.yo-reflection,.yo-air,.yo-radiance,.yo-halo,.yo-glow){display:none}\n}\n\n/* On a split desktop the chime on the far edge is cropped.\n   Catch the light on the flower ornament instead. */\n@media(max-aspect-ratio:3/2) {\n  .yn-opening[data-scene=glass] :is(.yo-spark,.yo-radiance) { left:79.9%;top:34.5%; }\n}\n\n.yn-opening .ya-rig,.yn-opening .ya-head {position:absolute;inset:0;pointer-events:none;}\n.yn-opening .ya-rig {animation:ya-cut var(--yo-run) linear both;}\n.yn-opening .ya-head {animation:ya-neck var(--yo-run) ease-in-out both;will-change:transform;}\n.yn-opening .ya-slot {overflow:hidden;contain:strict;}\n.yn-opening .ya-rig canvas {display:block;margin:0;padding:0;max-width:none;max-height:none;}\n.yn-opening .ya-slot canvas {position:absolute;left:0;top:0;width:100%;will-change:transform;}\n.yn-opening .ya-blink {animation:ya-blink var(--yo-run) steps(8,end) both;}\n.yn-opening .ya-jaw {animation:ya-jaw var(--yo-run) steps(12,end) both;}\n.yn-opening .ya-cheek {border-radius:50%;background:radial-gradient(ellipse,#f0585a81 0%,#f771794c 36%,transparent 72%);animation:ya-blush var(--yo-run) ease both;}\n@keyframes ya-cut {0%,73%{opacity:1}79%,100%{opacity:0}}\n@keyframes ya-neck {\n  0%,23% {transform:translate3d(0,0,0) rotate(0)}\n  34% {transform:translate3d(0,var(--ya-lift),0) rotate(var(--ya-lean))}\n  43% {transform:translate3d(0,var(--ya-sink),0) rotate(0)}\n  57% {transform:translate3d(var(--ya-shift),var(--ya-lift),0) rotate(var(--ya-tilt))}\n  66% {transform:translate3d(var(--ya-shift),0,0) rotate(var(--ya-rest))}\n  78%,100% {transform:translate3d(0,0,0) rotate(0)}\n}\n@keyframes ya-blink {\n  0%,38.5%{transform:translateY(0)}\n  40.5%,42.2%{transform:translateY(var(--ya-last))}\n  45.4%,56%{transform:translateY(0)}\n  59%,63.5%{transform:translateY(var(--ya-last))}\n  67.8%,100%{transform:translateY(0)}\n}\n@keyframes ya-jaw {\n  0%,42%{transform:translateY(0)}\n  55%,100%{transform:translateY(var(--ya-last))}\n}\n@keyframes ya-blush {0%,40%{opacity:0}57%{opacity:.72}72%,100%{opacity:0}}\n@media(prefers-reduced-motion:reduce){.yn-opening .ya-rig{display:none}}\n"};
    const asset=file=>require.asset('plugins/dsh-yanami-blue/assets/'+file);
    const model=createModel(catalog);
    return {
      inject:['theme','slots','configForms'],
      apply(ctx) {
        const form=ctx.configForms.get('yanami-blue-skin');
        const nativeForm=ctx.configForms.get('ui-theme');
        const initial=ctx.theme.getTheme().preference;
        function originalPreference(){
          const p=nativeForm.getSnapshot().value?.preference;
          const builtIn=v=>['light','dark','system'].includes(v);
          return builtIn(p)?p:builtIn(initial)?initial:'system';
        }
        function preferences(){
          const snap=form.getSnapshot();
          if(snap.status!=='ready'&&!snap.value?.studio&&!snap.value?.skin)return model.normalize({manual:'original'});
          return model.normalize(snap.value?.studio,snap.value?.skin||catalog.defaultTheme);
        }
        const store=createStore(model,preferences(),async data=>await form.set('studio',data)!==false);
        const opening=createOpening(store,asset);
        const subscribe=store.subscribe, snapshot=()=>store.view;
        const useView=()=>React.useSyncExternalStore(subscribe,snapshot,snapshot);
        function Frame({hero,children}){
          const s=useView();
          return h(React.Fragment,null,s.row && !s.focus && h('div',{className:'yn-v4-mask','aria-hidden':true},
            h('div',{className:'yn-v4-art',style:model.wallpaper(s,!!hero),'data-home':String(!!hero)})),children);
        }
        function Heading(){
          const s=useView();
          return s.row && h('span',{className:'yn-heading',role:'heading','aria-level':1},
            h('i',{className:'yn-sign','aria-hidden':true}),s.title);
        }
        function Gallery(){
          const ref=React.useRef(null);
          React.useLayoutEffect(()=>mountStudio(ref.current,store,asset,opening),[]);
          return h('div',{ref,'data-yn-studio':''});
        }
        function Icon(){
          return h('svg',{viewBox:'0 0 24 24',width:18,height:18,fill:'none',stroke:'currentColor',strokeWidth:1.65,strokeLinejoin:'round','aria-hidden':true},
            h('rect',{x:3,y:3,width:18,height:18,rx:5}),h('circle',{cx:9,cy:9,r:1.75}),h('path',{d:'M3.5 17l4.5-4 3 3 5-6 5 6'}));
        }
        function bindSkin(options,component){
          ctx.slots.inject(options.name,()=>{
            let remove;
            const update=()=>{
              if(store.view.row){if(!remove)remove=ctx.slots.register(options,component);}
              else if(remove){remove();remove=undefined;}
            };
            update();const off=subscribe(update);
            return ()=>{off();remove?.()};
          });
        }
        ctx.effect(()=>{
          const style=document.createElement('style');
          style.dataset.yanamiDesktop='4';style.textContent=css;document.head.append(style);
          const body=document.body;
          let registered,release,syncing=false;
          function clear(){
            body.classList.remove('yn-desktop');
            for(const key of ['ynTheme','ynDock','ynPreset','ynFocus'])delete body.dataset[key];
            body.style.removeProperty('--yn-glass');
            if(!release)return;
            const pref=originalPreference();release();release=null;registered=null;
            if(ctx.theme.getTheme().preference!==pref)ctx.theme.setTheme(pref);
          }
          function sync(){
            if(syncing)return;
            syncing=true;
            try {
              const s=store.view;
              if(!s.row){clear();return;}
              const row=s.row,id='yanami-4k-'+s.id;
              if(registered!==id){
                const last=release;
                release=ctx.theme.register({id,colorScheme:row.appearance,tokens:{
                  ...row.tokens,'--yn-image':'url('+JSON.stringify(asset(row.hero))+')'}});
                registered=id;ctx.theme.setTheme(id);last?.();
              }else if(ctx.theme.getTheme().preference!==id)ctx.theme.setTheme(id);
              body.classList.add('yn-desktop');
              body.dataset.ynTheme=s.id;body.dataset.ynDock=s.dock;body.dataset.ynPreset=row.preset;
              body.dataset.ynFocus=String(s.focus);
              body.style.setProperty('--yn-glass',(s.focus?100:s.look.glass)+'%');
            } finally {syncing=false;}
          }
          const offState=subscribe(sync),offForm=form.subscribe(()=>store.receive(preferences())),offTheme=ctx.on('theme/change',sync);
          sync();
          opening.arm();
          return ()=>{opening.close();offForm();offTheme();offState();store.close();clear();style.remove()};
        },'Yanami Studio');
        bindSkin({name:'conversation.hero.frame',id:'yanami-4k-frame'},Frame);
        bindSkin({name:'conversation.hero.brand.mark',priority:50},Heading);
        const id='yanami-4k-skins';
        ctx.slots.inject('settings.section',()=>ctx.slots.register({name:'settings.section',id,order:5,label:()=>'主题皮肤'},Gallery));
        ctx.slots.inject('settings.section.icon',()=>ctx.slots.register({name:'settings.section.icon',id},Icon));
      }
    };
  }
});

})();
