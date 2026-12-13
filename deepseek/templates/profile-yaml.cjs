// Parse with the YAML implementation shipped in the target desktop application.
const {createRequire}=require('node:module');
const yaml=createRequire(process.argv[2])('yaml');
const {action,raw,oldURL,newURL,reference}=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
const id='yanami-blue-skin';
function parse(text) {
  const doc=yaml.parseDocument(text||'',{uniqueKeys:true,prettyErrors:false});
  if(doc.errors.length) throw Error('Profile YAML: '+doc.errors[0].message);
  if(!doc.contents) doc.contents=doc.createNode([]);
  if(!yaml.isSeq(doc.contents)) throw Error('Profile YAML must have a list root.');
  return doc;
}
const doc=parse(raw);
function signature(d) {
  // Preserve unrelated edits and comments when the host rewrites the flow style
  // of the loader on the first native settings save.
  const comments=[];
  const note=value=>{if(value) comments.push(value.trim());};
  note(d.commentBefore);
  yaml.visit(d,{Node(_,node){note(node.commentBefore); note(node.comment);}});
  note(d.comment);
  return JSON.stringify([d.toJS(),comments]);
}
if(action==='equivalent') {
  process.stdout.write(JSON.stringify(signature(doc)===signature(parse(reference))));
  return;
}
function omitRoot(node) {
  const at=doc.contents.items.indexOf(node);
  if(at<0)return;
  const comments=[node.commentBefore,node.comment].filter(Boolean);
  doc.contents.items.splice(at,1);
  if(!comments.length)return;
  const next=doc.contents.items[at];
  if(next)next.commentBefore=[...comments,next.commentBefore].filter(Boolean).join('\n');
  else doc.comment=[...comments,doc.comment].filter(Boolean).join('\n');
}
const owns=[], prefs=[];
for(const group of doc.contents.items) {
  if(!yaml.isMap(group))continue;
  if(group.get('id')===id) prefs.push(group);
  const items=group.get('insert',true);
  if(yaml.isSeq(items)) for(const row of items.items) {
    if(yaml.isMap(row)&&row.get('id')===id) owns.push({group,items,row});
  }
}
if(owns.length>1||prefs.length>1)throw Error('Conflicting Yanami entries in this profile.');
const own=owns[0], pref=prefs[0], url=own?.row.get('name');
const choice=pref?.get('config',true);
if(pref && (!own || pref.items.length!==3 || pref.get('name')!==url || !yaml.isMap(choice) ||
  choice.items.some(k=>!['skin','studio'].includes(k.key.value)) ||
  (choice.has('studio') && typeof choice.get('studio')!=='string') ||
  (choice.has('skin') && !['05','06','11','12','19','35','39','40','42','45','original'].includes(choice.get('skin'))))) {
  throw Error('Unrecognized Yanami entry; the existing configuration was preserved.');
}
if(action==='inspect'){process.stdout.write(JSON.stringify({url:url??null,skin:choice?.get('skin')??null,studio:choice?.get('studio')??null}));return;}
if(action==='strip-setting'){
  if(pref)omitRoot(pref);
  process.stdout.write(pref?doc.toString({lineWidth:0}):raw);return;
}
if(action==='restore-setting'){
  const source=parse(reference);
  const prior=source.contents.items.find(group=>yaml.isMap(group)&&group.get('id')===id);
  if(!prior&&!pref){process.stdout.write(raw);return;}
  // Restore the old plugin's entire preference entry. Old installers know
  // nothing about the studio JSON field and must never encounter it.
  if(prior&&pref) doc.contents.items[doc.contents.items.indexOf(pref)]=prior.clone();
  else if(pref)omitRoot(pref);
  else if(prior)doc.contents.add(prior.clone());
  process.stdout.write(doc.toString({lineWidth:0}));return;
}
if(action==='add'){
  if(own)throw Error('A Yanami loader already exists.');
  const group={insert:[{id,name:newURL}]};
  if(!doc.contents.flow && !/^\.\.\.\s*(?:#.*)?$/m.test(raw) && !/^%/m.test(raw)) {
    const eol=raw.includes('\r\n')?'\r\n':'\n';
    const combined=raw+(raw&&!raw.endsWith('\n')?eol:'')+yaml.stringify([group]).replaceAll('\n',eol);
    const check=parse(combined);
    if(check.contents.items.length===doc.contents.items.length+1){process.stdout.write(combined);return;}
  }
  doc.contents.flow=false;
  doc.contents.add(doc.createNode(group));
}else{
  if(!own||url!==oldURL||own.row.items.length!==2)throw Error('The installed loader was edited. Please check its entry.');
  if(action==='switch'){
    const ranges=[own.row,...(pref?[pref]:[])].map(n=>n.get('name',true).range).sort((a,b)=>b[0]-a[0]);
    let output=raw;
    for(const [start,end] of ranges)output=output.slice(0,start)+JSON.stringify(newURL)+output.slice(end);
    process.stdout.write(output);return;
  }
  if(action!=='remove')throw Error('Unknown YAML operation.');
  own.items.items.splice(own.items.items.indexOf(own.row),1);
  if(!own.items.items.length&&own.group.items.length===1)omitRoot(own.group);
  if(pref)omitRoot(pref);
}
process.stdout.write(doc.toString({lineWidth:0}));
