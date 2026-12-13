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
