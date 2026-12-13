// Verify the launch gate independently of app window creation.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const code=['state','opening'].map(name=>fs.readFileSync(path.join(__dirname,'../src/'+name+'.js'),'utf8')).join('\n');
const catalog=require('../plugin/themes.json');
function check(input,option={}){
  const window=new EventTarget(),document=new EventTarget();
  const motion=new EventTarget();
  motion.matches=!!option.reduced;
  window.top=window; window.matchMedia=()=>motion;
  document.body={};document.hidden=false;
  let ready=!option.wait;
  let reads=0;
  document.querySelector=()=>ready?{getClientRects:()=>[1]}:null;
  document.createElement=()=>({style:{setProperty(){}},dataset:{},appendChild(){},setAttribute(){},addEventListener(){},remove(){},decode(){return new Promise(()=>{})}});
  class Observer { observe(){} disconnect(){} }
  const {model,opening}=new Function('window','document','MutationObserver','performance','catalog',code+
    ';return {model:createModel(catalog),opening:createOpening}')(window,document,Observer,{getEntriesByType:()=>[{type:option.navigation||'navigate'}]},catalog);
  const prefs=model.normalize(input);
  const mock={prefs,view:model.state(prefs,new Date(),false),subscribe(){return ()=>{}}};
  const op=opening(mock,()=>{reads++;return 'local.jpg'});
  op.arm();
  if(option.wait){window.dispatchEvent(new Event('keydown'));ready=true;document.dispatchEvent(new Event('visibilitychange'))}
  if(option.input)window.dispatchEvent(new Event('keydown'));
  op.arm();op.close();
  return reads;
}
assert.equal(check({}),1);
assert.equal(check({},{input:true}),1);
assert.equal(check({manual:'original'}),0);
assert.equal(check({focus:true}),0);
assert.equal(check({opening:false}),0);
assert.equal(check({},{wait:true}),0);
assert.equal(check({},{navigation:'reload'}),0);
assert.equal(check({},{reduced:true}),0);
console.log('PASS once per window, original, focus, off, early typing, reload and reduced motion');

// All art coordinates are local to each original 720 × 405 composition.
const sheets=new Function(fs.readFileSync(path.join(__dirname,'../src/acting.js'),'utf8')+';return actingSheets;')();
assert.deepEqual(Object.keys(sheets).sort(),Object.keys(catalog.variants).sort());
for(const [id,{box,joint,head,eyes,mouth}] of Object.entries(sheets)){
  const [l,t,r,b]=box;
  const within=([x,y])=>assert.ok(x>=l&&x<=r&&y>=t&&y<=b,id+' face registration');
  assert.ok(l>=0&&r<=720&&t>=0&&b<=405&&l<r&&t<b);
  within(joint);within(mouth);
  assert.match(head,/^M.+Z$/);
  assert.equal(eyes.length,id==='19'?1:2);
  for(const [outline,x,y,x2,y2] of eyes){
    assert.match(outline,/^M.+Z$/);within([x,y]);within([x2,y2]);
  }
}
console.log('PASS 10 poses, 19 eyelid contours and 10 mouths');
