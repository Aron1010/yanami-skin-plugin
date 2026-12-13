// One session belongs to one newly launched Codex process. File descriptors
// 3 and 4 are an anonymous duplex channel. The page session is released after loading.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {StringDecoder} from 'node:string_decoder';
import {createModel} from './model.mjs';
const HERE=path.dirname(fileURLToPath(import.meta.url));
if(process.argv[2]!=='--from-workspace')throw Error('Start Codex from the official icon.');
const CLIENT='/Applications/ChatGPT.app/Contents/MacOS/ChatGPT';
const stateDir=path.join(os.homedir(),'Library/Application Support/YanamiCodexStudio');
fs.mkdirSync(stateDir,{recursive:true,mode:0o700});
if(fs.lstatSync(stateDir).isSymbolicLink())throw Error('Unexpected studio folder');
const STATE_FILE=path.join(stateDir,'prefs.json');
const assetsDir=path.join(HERE,'assets');
const REV=302;
const catalog=JSON.parse(fs.readFileSync(path.join(HERE,'themes.json'),'utf8'));
const renderer=fs.readFileSync(path.join(HERE,'studio.js'),'utf8');
const model=createModel(catalog);
const thumbs=Object.fromEntries(model.rows.map(r=>[r.thumb,'data:image/jpeg;base64,'+
  fs.readFileSync(path.join(assetsDir,r.thumb),'base64')]));
function readPrefs(){
 try{
   const data=JSON.parse(fs.readFileSync(STATE_FILE,'utf8'));
   // V2's dock refers to a corner vignette. Do not mistake it for a
   // composer position or reuse its overlaid-image intensity.
   const looks=Object.fromEntries(Object.entries(data.looks||{}).map(([k,{x,y,zoom}])=>[k,{x,y,zoom}]));
   return model.normalize({...data,looks});
 }catch{return model.normalize({})}
}
function atomic(name,data){
 const temp=name+'.'+process.pid+'.tmp';
 fs.writeFileSync(temp,JSON.stringify(data)+'\n',{mode:0o600,flag:'wx'});
 fs.renameSync(temp,name);
}
const prefs=readPrefs();
const started=Date.now();
const child=spawn(CLIENT,['--remote-debugging-pipe'],{
  stdio:['ignore','ignore','ignore','pipe','pipe'],cwd:os.homedir()
});
const channelIn=child.stdio[4],channelOut=child.stdio[3];
const summary={version:REV,originalPid:Number(process.argv[3]),pid:child.pid,started:new Date(started).toISOString()};
function note(values){
 Object.assign(summary,values);
 try{atomic(path.join(stateDir,'last-launch.json'),summary)}catch{}
}
note({stage:'starting'});
const pending=new Map(),handled=new Set();
let serial=0,exited=false,ended=false,busy=false,nextTick,introUsed=false;
function send(method,params={},sessionId){
 if(ended||exited)return Promise.reject(Error('Client closed'));
 return new Promise((resolve,reject)=>{
   const id=++serial;
   const timer=setTimeout(()=>{pending.delete(id);reject(Error(method+' timed out'))},6500);
   pending.set(id,{resolve,reject,timer});
   channelOut.write(JSON.stringify({method,id,params,sessionId})+'\0',e=>{
     if(e&&pending.delete(id)){clearTimeout(timer);reject(e)}
   });
 });
}
function finish(){
 if(ended)return;
 ended=true;clearTimeout(nextTick);
 for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('Session ended'))}
 pending.clear();
}
child.on('error',()=>{note({stage:'spawn failed'});finish();process.exitCode=1});
child.on('exit',()=>{exited=true;finish();note({closed:true})});
channelOut.on('error',finish);
channelIn.on('error',finish);
channelIn.on('close',finish);
function onMessage(m){
 if(m.id){
   const receipt=pending.get(m.id);if(!receipt)return;
   pending.delete(m.id);clearTimeout(receipt.timer);
   if(m.error)receipt.reject(Error('Page unavailable'));else receipt.resolve(m.result);
   return;
 }
}
let carry='';
const decoder=new StringDecoder('utf8');
channelIn.on('data',buf=>{
 const lines=(carry+decoder.write(buf)).split('\0');carry=lines.pop();
 for(const line of lines){
   if(!line)continue;
   try{onMessage(JSON.parse(line))}catch{}
 }
});
// Only the first-party desktop document. Ignore browser panes, plug-in
// pages, sign-in, devtools, and every HTTP(S) target.
const eligible=t=>{
 if(t.type!=='page'||t.attached)return false;
 try{
   const url=new URL(t.url);
   return url.protocol==='app:'&&url.host==='-'&&!url.username&&!url.password&&['/','/index.html'].includes(url.pathname);
 }catch{return false}
};
const guard=`window===window.top && location.protocol==='app:' && location.host==='-' && ['/','/index.html'].includes(location.pathname)`;
async function load(target){
 const {sessionId}=await send('Target.attachToTarget',{targetId:target.targetId,flatten:true});
 const post=(method,params={})=>send(method,params,sessionId);
 let ok=false;
 try{
  const tree=await post('Page.getFrameTree');
  const frameId=tree.frameTree.frame.id;
  const {executionContextId}=await post('Page.createIsolatedWorld',{frameId,worldName:'Yanami Codex appearance 3'});
  const run=async body=>{
   const reply=await post('Runtime.evaluate',{contextId:executionContextId,
     expression:'(()=>{if(!('+guard+'))return null;'+body+'})()',returnByValue:true,silent:true});
   if(reply.exceptionDetails)throw Error('Unable to load the skin');
   return reply.result.value;
  };
  const allowed=await run(`return !!(document.body&&document.head&&
    document.querySelector('main[data-app-shell-main-surface],main#app-shell-main,[data-app-shell-main-pane]')&&
    document.querySelector('aside[data-app-shell-left-panel-appearance],#app-shell-sidebar,[data-app-navigation-rail],[data-codex-composer-root],form[data-composer-placement]')&&
    !document.querySelector('input[type=password],input[type=email],input[autocomplete=one-time-code]'))`);
  if(!allowed)return;
  const intro=!introUsed&&await run('return performance.now()<16000 && !navigator.userActivation?.hasBeenActive');
  const ready=await run(`if(!window.__YANAMI_CX_V3__) ${renderer}(${JSON.stringify({catalog,thumbs,prefs,rev:REV,intro})});return window.__YANAMI_CX_V3__.status();`);
  if(!ready)return;
  if(!introUsed)note({stage:'mounted',mountedMs:Date.now()-started,theme:ready.id,intro,openingMs:ready.duration,acting:ready.acting,opening:ready.enabled});
  const rows=model.rows.slice().sort((a,b)=>Number(b.id===ready.id)-Number(a.id===ready.id));
  for(const row of rows){
    const jpeg=await fs.promises.readFile(path.join(assetsDir,row.hero),'base64');
    await run('window.__YANAMI_CX_V3__.add('+JSON.stringify(row.id)+',"'+jpeg+'")');
    if(row===rows[0])await run('window.__YANAMI_CX_V3__.begin()');
  }
  const applied=await run('const a=window.__YANAMI_CX_V3__;return a.status()');
  if(!applied||applied.total!==rows.length)throw Error('Incomplete gallery');
  handled.add(target.targetId);
  if(!introUsed)note({stage:'ready',surfaceMs:Date.now()-started,count:applied.total,theme:applied.id});
  introUsed=true;ok=true;
 }finally{
  await send('Target.detachFromTarget',{sessionId}).catch(()=>{});
  if(ok)note({detached:true});
 }
}
function schedule(ms){
 if(ended||exited)return;
 clearTimeout(nextTick);nextTick=setTimeout(pump,ms);
}
async function pump(){
 if(ended||exited||busy)return;
 busy=true;
 try{
  const {targetInfos}=await send('Target.getTargets');
  const valid=targetInfos.filter(eligible);
  if(summary.detached&&summary.verifiedFree===undefined&&valid.some(t=>handled.has(t.targetId))){
    note({verifiedFree:valid.filter(t=>handled.has(t.targetId)).every(t=>!t.attached)});
  }
  for(const id of handled)if(!valid.some(t=>t.targetId===id))handled.delete(id);
  for(const target of valid)if(!handled.has(target.targetId))await load(target);
 }catch{
  if(!ended&&Date.now()-started>14000&&!summary.surfaceMs)note({stage:'waiting for main window'});
 }finally{
  busy=false;
  schedule(Date.now()-started<13000&&!summary.surfaceMs?180:3500);
 }
}
schedule(0);
