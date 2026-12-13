window.__ModuleLoader__.load({
  id:'dsh-yanami-blue',
  factory(require) {
    const React=require('react'), h=React.createElement;
    const {catalog,css}=__YANAMI_DATA__;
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
