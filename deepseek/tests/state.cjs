const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const model=new Function(fs.readFileSync(path.join(__dirname,'../src/state.js'),'utf8')+';return createModel;')()(
  require('../plugin/themes.json')
);
const date=(h,m)=>new Date(2026,11,1,h,m);
const config=model.normalize({mode:'clock'});
for(const [h,m,id] of [[0,0,'40'],[6,59,'40'],[7,0,'11'],[11,59,'11'],[12,0,'39'],[17,0,'19'],[20,0,'06'],[23,0,'40'],[23,59,'40']]){
  assert.equal(model.resolve(config,date(h,m),false),id);
}
const system=model.normalize({mode:'system',night:'42',day:'invalid'});
assert.equal(model.resolve(system,date(8,0),true),'06');
assert.equal(model.resolve(system,date(23,0),false),'11');
assert.equal(model.normalize('','42').manual,'42');
assert.equal(model.normalize('bad','original').manual,'original');
assert.equal(model.state(model.normalize({manual:'original'}),date(6,0),false).row,null);
const p=model.normalize({times:[['12:00','06'],['12:00','11']],favorites:['42','invalid','42'],looks:{'06':{zoom:234,home:-1},other:{}}});
assert.equal(p.times.length,5);assert.deepEqual(p.favorites,['42']);assert.equal(p.looks['06'].zoom,200);assert.equal(p.looks['06'].home,0);
for (const row of model.rows) {
 const v=model.state(model.normalize({manual:row.id}),date(12,0),false);
 assert.equal(v.row.id,row.id);assert.equal(v.title,row.copywriting.emptyStateTitle);
 assert.equal(model.wallpaper(v,true).opacity,1);assert.equal(model.wallpaper(v,false).opacity,.09);
 assert.equal(model.wallpaper({...v,focus:true},true).opacity,0);
}
console.log('PASS schedule boundaries, system, defaults, legacy, validation, 10 presets');

assert.equal(model.normalize({manual:'35'}).opening,true);
assert.equal(model.normalize({opening:false}).opening,false);
assert.equal(model.normalize({openingMs:15000}).openingMs,4000);
for(const openingMs of [1600,2400,3400,4000])assert.equal(model.normalize({openingMs,openingCut:2}).openingMs,openingMs);
console.log('PASS opening defaults, opt-out and duration bounds');

assert.equal(model.normalize({openingMs:2400}).openingMs,4000);
assert.equal(model.normalize({manual:'35'}).openingMs,4000);

assert.equal(model.normalize({openingCut:2,openingMs:4000}).acting,true);
assert.equal(model.normalize(JSON.stringify({acting:false})).acting,false);
assert.equal(model.normalize({acting:false}).opening,true);
assert.equal(model.normalize({opening:false}).acting,true);
console.log('PASS character motion defaults and independent opt-out');
