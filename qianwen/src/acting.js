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
