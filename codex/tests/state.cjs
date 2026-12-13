const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const model=new Function(fs.readFileSync(path.join(__dirname,'../src/state.js'),'utf8')+';return createModel;')()(
  require('../themes.json')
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
 assert.equal(model.wallpaper(v,true).opacity,1);assert.equal(model.wallpaper(v,false).opacity,row.threadOpacity/100);
 assert(row.threadOpacity>=34 && row.threadOpacity<=44);
 for(const value of [0,24,73,100]){
   const saved=model.normalize({manual:row.id,looks:{[row.id]:{thread:value}}});
   assert.equal(model.wallpaper(model.state(saved,date(11,0),false),false).opacity,value/100);
 }
 assert.equal(model.wallpaper({...v,focus:true},true).opacity,0);
}
console.log('PASS schedule boundaries, system, defaults, legacy, validation, 10 presets');

assert.equal(model.normalize({manual:'35'}).opening,true);
assert.equal(model.normalize({opening:false}).opening,false);
assert.equal(model.normalize({openingMs:15000}).openingMs,4000);
for(const openingMs of [1600,2400,3400,4000])assert.equal(model.normalize({openingMs,openingCut:2}).openingMs,4000);
console.log('PASS opening defaults, opt-out and duration bounds');

assert.equal(model.normalize({openingMs:2400}).openingMs,4000);
assert.equal(model.normalize({manual:'35'}).openingMs,4000);

assert.equal(model.normalize({openingCut:2,openingMs:4000}).acting,true);
assert.equal(model.normalize(JSON.stringify({acting:false})).acting,false);
assert.equal(model.normalize({acting:false}).opening,true);
assert.equal(model.normalize({opening:false}).acting,true);
console.log('PASS character motion defaults and independent opt-out');

assert.equal(model.defaults('42').thread,44);
assert.equal(new Set(model.rows.map(r=>r.hero)).size,10);
assert.equal(new Set(model.rows.map(r=>r.preset)).size,10);
assert.equal(new Set(model.rows.map(r=>r.tokens['--yn-position'])).size,10);
console.log('PASS per-theme defaults, original overrides, distinct artwork, positions and visual presets');
for(const row of model.rows) {
 const s=model.state(model.normalize({manual:row.id}),date(10,0),false);
 for(const [width,height] of [[1232,800],[1651,900],[960,690],[1820,1080],[2120,800],[1160,1400]]){
   const paper=model.wallpaper(s,false,{width,height});
   const [left,top]=paper.backgroundPosition.split(' ').map(parseFloat);
   const w=parseFloat(paper.backgroundSize),h=w*9/16;
   assert(left<=.001 && top<=.001 && left+w>=width-.001 && top+h>=height-.001,row.id+' cover');
   if(width>=1200){
     const [fx,fy,side]=row.threadAnchor;
     const x=left+fx*w/720,y=top+fy*h/405;
     assert(x>0&&x<width&&y>0&&y<height,row.id+' eyes in frame');
     assert(side==='left'? x<width*.23 : x>width*.77,row.id+' clear of centre');
   }
 }
 assert.equal(model.wallpaper(s,true,{width:1500,height:800}).backgroundSize,'cover');
 assert.equal(model.wallpaper(s,false,{width:700,height:700}).backgroundSize,'cover');
 const manual={...s,look:{...s.look,zoom:140}};
 assert.equal(model.wallpaper(manual,false,{width:1500,height:800}).backgroundSize,'cover');
}
console.log('PASS 60 thread frames, side alignment, home and narrow layouts and manual crop');
