window.__ModuleLoader__.load({
  id: 'dsh-yanami-blue',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { catalog, css } = __YANAMI_DATA__;
    const rows = Object.values(catalog.variants).sort((a, b) => a.cardMeta.order - b.cardMeta.order);
    const original = catalog.original;
    const choices = [...rows, original];
    const sectionId = 'yanami-4k-skins';
    const asset = filename => require.asset('plugins/dsh-yanami-blue/assets/' + filename);
    const miniKeys = ['input', 'ink', 'muted', 'accent', 'second', 'line', 'canvas', 'sidebar', 'border', 'radius', 'shadow', 'trim'];

    // Restrict candidate-local tokens to the miniature. The card's text and
    // navigation always use the currently active, contrast-matched page palette.
    const miniStyles = new Map(rows.map(row => [
      row.id, Object.fromEntries(miniKeys.map(key => ['--yn-' + key, row.tokens['--yn-' + key]]))
    ]));

    function PaletteIcon() {
      return h('svg', {width:18, height:18, viewBox:'0 0 24 24', fill:'none', stroke:'currentColor',
        strokeWidth:1.6, strokeLinecap:'round', strokeLinejoin:'round', 'aria-hidden':true, focusable:false},
        h('path', {d:'M20.6 12.3c-.9 1.5-2.7 1.8-4.4 1.5-1.3-.3-2.3.4-2.3 1.5 0 1 .9 1.7.9 2.9 0 1.4-1.3 2.5-3.1 2.5a9 9 0 1 1 .5-18c5.1 0 9 3.4 9 7.2 0 1-.2 1.7-.6 2.4Z'}),
        ...[[7.5,9.4],[11.5,6.7],[15.8,7.6]].map(([cx,cy]) =>
          h('circle',{key:cx,cx,cy,r:1.05,fill:'currentColor',stroke:'none'})));
    }
    function MiniComposer({row}) {
      return h('span', {className:'yn-mini', 'data-dock':row.cardMeta.miniDock, 'data-preset':row.preset,
        style:miniStyles.get(row.id), 'aria-hidden':true},
        h('span',{className:'yn-mini-lines'},h('i'),h('i')),
        h('span',{className:'yn-mini-send'}));
    }
    function SkinCard({row, mode, active, onSelect}) {
      const native = row.id === original.id;
      const appearance = mode === 'dark' ? '暗色' : '浅色';
      const number = row.cardMeta.order;
      const thumbnail = native ? row.thumbs[mode] : row.thumb;
      const captionId = React.useId();
      const activeBadge = active && h('span',{className:'yn-current-badge'},'✓ 使用中');
      return h('li',{className:native ? 'yn-native-row' : undefined},h('button',{
        type:'button', className:'yn-skin-card', 'data-yn-card':row.id, 'data-mode':mode,
        'aria-pressed':active, 'aria-label':number+' '+row.shortName+'，'+appearance,
        'aria-describedby':captionId, onClick:() => onSelect(row.id)
      },
        h('span',{className:'yn-card-art'},
          h('img',{src:asset(thumbnail),width:720,height:405,alt:'',decoding:'async',
            style:{objectPosition:native ? 'center' : row.tokens['--yn-position']}}),
          h('span',{className:'yn-card-tags'},
            h('span',{className:'yn-card-number'},number),h('span',null,row.cardMeta.badge)),
          !native && activeBadge,
          !native && h(MiniComposer,{row})),
        h('span',{className:'yn-card-info'},
          h('span',{className:'yn-card-line'},
            h('span',{className:'yn-card-title'},row.shortName),h('span',{className:'yn-mode-badge'},appearance),
            native && activeBadge),
          h('span',{className:'yn-card-subtitle'},row.cardMeta.subtitle),
          h('span',{className:'yn-card-description',id:captionId},row.cardMeta.description))));
    }

    return {
      inject:['theme','slots','configForms'],
      apply(ctx) {
        const form = ctx.configForms.get('yanami-blue-skin');
        const nativeForm = ctx.configForms.get('ui-theme');
        const system = window.matchMedia('(prefers-color-scheme: dark)');
        const initial = ctx.theme.getTheme().preference;
        const builtin = id => ['system','dark','light'].includes(id);
        const nativePreference = () => {
          const pref = nativeForm.getSnapshot().value?.preference;
          return builtin(pref) ? pref : (builtin(initial) ? initial : 'system');
        };
        const nativeScheme = () => {
          const hostTheme = ctx.theme.getTheme();
          if (builtin(hostTheme.preference)) return hostTheme.active.colorScheme;
          const pref = nativePreference();
          return pref === 'system' ? (system.matches ? 'dark' : 'light') : pref;
        };
        const watchNative = notify => {
          const stop = nativeForm.subscribe(notify);
          const stopTheme = ctx.on('theme/change',notify);
          system.addEventListener('change',notify);
          return () => { stop(); stopTheme(); system.removeEventListener('change',notify); };
        };
        const listeners = new Set();
        const subscribe = notify => { listeners.add(notify); return () => listeners.delete(notify); };
        const notify = () => { for (const fn of listeners) fn(); };
        let pending = null;
        const current = () => {
          if (pending) return pending.key;
          const snap = form.getSnapshot();
          const saved = snap.value?.skin;
          if (saved === original.id || Object.hasOwn(catalog.variants,saved)) return saved;
          return snap.status === 'ready' ? catalog.defaultTheme : original.id;
        };
        const useCurrent = () => React.useSyncExternalStore(subscribe,current,current);
        async function choose(key) {
          if (key === current()) return true;
          const request = {key};
          pending = request;
          notify();
          // ConfigForm serializes writes and reports rejected writes as false.
          // Only the last click may settle (or roll back) the visual selection.
          let accepted = false;
          try { accepted = await form.set('skin',key); } catch { /* handled in the gallery */ }
          if (pending !== request) return true;
          pending = null;
          notify();
          return accepted;
        }

        function Gallery() {
          const active = useCurrent();
          const appearance = React.useSyncExternalStore(watchNative,nativeScheme,nativeScheme);
          const [filter,setFilter] = React.useState('all');
          const [failure,setFailure] = React.useState('');
          const titleId = React.useId();
          const modeOf = row => row.id === original.id ? appearance : row.appearance;
          async function select(key) {
            setFailure('');
            if (!await choose(key)) setFailure('皮肤未能保存，已恢复上次的选择。请再试一次。');
          }
          return h('section',{className:'yn-gallery','aria-labelledby':titleId},
            h('div',{className:'yn-gallery-header'},
              h('h2',{id:titleId},'内置皮肤方案（10 套八奈见 + 宿主原版）'),
              h('p',null,'点击卡片即刻切换，无需刷新页面')),
            h('div',{className:'yn-gallery-filters',role:'group','aria-label':'按外观筛选'},
              ...[['all','全部'],['dark','暗色'],['light','浅色']].map(([id,label]) => {
                const count = id === 'all' ? choices.length : choices.filter(row => modeOf(row) === id).length;
                return h('button',{key:id,type:'button','data-yn-filter':id,'aria-pressed':filter===id,onClick:()=>setFilter(id)},
                  label,' ',h('span',null,count));
              })),
            failure && h('p',{className:'yn-save-error',role:'alert'},failure),
            h('ul',{className:'yn-card-grid'},
              ...choices.filter(row => filter==='all' || modeOf(row)===filter).map(row =>
                h(SkinCard,{key:row.id,row,mode:modeOf(row),active:active===row.id,onSelect:select}))));
        }

        function Frame({hero,children}) {
          return h(React.Fragment,null,h('div',{className:'yn-art','data-home':String(Boolean(hero)),'aria-hidden':true}),children);
        }
        function Heading() {
          const row = catalog.variants[useCurrent()];
          return row && h('span',{className:'yn-heading',role:'heading','aria-level':1},
            h('i',{className:'yn-sign','aria-hidden':true}),row.copywriting.emptyStateTitle);
        }
        // Relinquish both conversation slots for the original appearance so the
        // host can render its own greeting, animated mark and default frame.
        function skinSlot(options, component) {
          ctx.slots.inject(options.name, () => {
            let remove;
            function syncSlot() {
              if (current() !== original.id) {
                if (!remove) remove = ctx.slots.register(options,component);
              } else if (remove) {
                remove(); remove = undefined;
              }
            }
            const stop = subscribe(syncSlot);
            syncSlot();
            return () => { stop(); if (remove) remove(); };
          });
        }
        ctx.effect(() => {
          const style = document.createElement('style');
          style.dataset.yanamiDesktop = '4k'; style.textContent = css; document.head.appendChild(style);
          const body = document.body;
          let registeredKey, unregister, synchronizing = false;
          function clearSkin() {
            body.classList.remove('yn-desktop');
            delete body.dataset.ynTheme; delete body.dataset.ynPreset; delete body.dataset.ynDock;
            if (!unregister) return;
            const preference = nativePreference();
            unregister(); unregister = undefined; registeredKey = undefined;
            if (ctx.theme.getTheme().preference !== preference) ctx.theme.setTheme(preference);
          }
          function sync() {
            if (synchronizing) return;
            synchronizing = true;
            try {
              const key = current();
              if (key === original.id) { clearSkin(); return; }
              const row = catalog.variants[key], id = 'yanami-4k-'+key;
              if (registeredKey !== key) {
                const previous = unregister;
                unregister = ctx.theme.register({id, colorScheme:row.appearance,
                  tokens:{...row.tokens,'--yn-image':'url('+JSON.stringify(asset(row.hero))+')'}});
                registeredKey = key;
                ctx.theme.setTheme(id);
                if (previous) previous();
              } else if (ctx.theme.getTheme().preference !== id) ctx.theme.setTheme(id);
              body.classList.add('yn-desktop');
              body.dataset.ynTheme=key; body.dataset.ynPreset=row.preset; body.dataset.ynDock=row.dock;
            } finally { synchronizing=false; }
          }
          const stopState=subscribe(sync), stopForm=form.subscribe(notify), stopTheme=ctx.on('theme/change',sync);
          sync();
          return () => { stopForm();stopTheme();stopState();clearSkin();style.remove(); };
        },'Yanami desktop gallery');
        skinSlot({name:'conversation.hero.frame',id:'yanami-4k-frame'},Frame);
        skinSlot({name:'conversation.hero.brand.mark',priority:50},Heading);
        ctx.slots.inject('settings.section',() => ctx.slots.register({
          name:'settings.section',id:sectionId,order:5,label:()=>'主题皮肤'
        },Gallery));
        ctx.slots.inject('settings.section.icon',() => ctx.slots.register({
          name:'settings.section.icon',id:sectionId
        },PaletteIcon));
      }
    };
  }
});
