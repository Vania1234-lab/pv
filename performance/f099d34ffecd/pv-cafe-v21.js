/* PV Game V21. Original café interior; no shared room, user messages or client-side wallet mutations. */
(() => {
'use strict';
const W=640,H=432,RENDER_SCALE=2.4;
const stations=[
 {id:'counter',name:'Balcão',icon:'☕',x:120,y:181},
 {id:'riddle',name:'Seu Antônio',icon:'💡',x:248,y:118},
 {id:'jornal',name:'Jornal da Vila',icon:'📰',x:344,y:122},
 {id:'leitura',name:'Cantinho da leitura',icon:'📚',x:536,y:217},
 {id:'games',name:'Mesa de jogos',icon:'♟',x:407,y:354}
];
// Furniture footprints in the 640×432 reference coordinates of the V22 art.
const solid=[[23,75,206,78],[284,77,112,32],[448,75,171,123],[414,69,33,36],
 [65,222,96,73],[95,194,23,28],[46,241,20,31],[161,240,20,28],[96,288,22,30],
 [242,217,96,69],[274,190,25,28],[222,240,20,26],[276,281,24,30],
 [358,251,101,71],[397,229,24,26],[397,311,25,35],
 [499,239,115,64],[503,329,106,51],[32,336,86,43],[15,382,28,32],[591,382,32,33]];

const clear=(x,y)=>x>=18&&x<=622&&y>=78&&y<=411&&!solid.some(([a,b,w,h])=>x>a-5&&x<a+w+5&&y>b-4&&y<b+h+5);
// V22.2: continuous movement with a shared collision-aware route planner.
const SPEED=80,STEP=4,GRID_W=W/STEP+1,GRID_H=H/STEP+1;
let walkGrid=null;
function segmentClear(ax,ay,bx,by){
 const count=Math.max(1,Math.ceil(Math.hypot(bx-ax,by-ay)/.75));
 for(let k=0;k<=count;k++){const q=k/count;if(!clear(ax+(bx-ax)*q,ay+(by-ay)*q))return false;}
 return true;
}
function pathBetween(sx,sy,tx,ty){
 if(!clear(sx,sy))return [];
 if(segmentClear(sx,sy,tx,ty))return Math.hypot(tx-sx,ty-sy)>.05?[[tx,ty]]:[];
 if(!walkGrid){walkGrid=new Uint8Array(GRID_W*GRID_H);for(let i=0;i<walkGrid.length;i++)walkGrid[i]=clear(i%GRID_W*STEP,Math.floor(i/GRID_W)*STEP)?1:0;}
 const point=i=>[i%GRID_W*STEP,Math.floor(i/GRID_W)*STEP],index=(a,b)=>b*GRID_W+a;
 const ix=Math.round(sx/STEP),iy=Math.round(sy/STEP);
 let start=-1,nearest=Infinity;
 for(let b=iy-2;b<=iy+2;b++)for(let a=ix-2;a<=ix+2;a++){if(a<0||a>=GRID_W||b<0||b>=GRID_H)continue;const n=index(a,b),px=a*STEP,py=b*STEP,d=Math.hypot(px-sx,py-sy);if(walkGrid[n]&&d<nearest&&segmentClear(sx,sy,px,py)){start=n;nearest=d;}}
 if(start<0)return [];
 const parents=new Int32Array(walkGrid.length).fill(-1),queue=[start];parents[start]=start;let best=start,distance=Infinity;
 for(let h=0;h<queue.length;h++){
  const i=queue[h],a=i%GRID_W,b=Math.floor(i/GRID_W),d=(a*STEP-tx)**2+(b*STEP-ty)**2;
  if(d<distance){distance=d;best=i;if(d<=STEP*STEP/2&&segmentClear(a*STEP,b*STEP,tx,ty))break;}
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const na=a+dx,nb=b+dy;if(na<0||nb<0||na>=GRID_W||nb>=GRID_H)continue;
   const n=index(na,nb);if(parents[n]!==-1||!walkGrid[n])continue;parents[n]=i;queue.push(n);
  }
 }
 let nodes=[];for(let i=best;;i=parents[i]){nodes.push(point(i));if(i===start)break;}nodes.reverse();
 const end=nodes.at(-1);if(segmentClear(end[0],end[1],tx,ty))nodes.push([tx,ty]);
 // Remove right-angle grid steps whenever a direct line does not clip furniture.
 const result=[];let px=sx,py=sy,i=0;
 while(i<nodes.length){let j=nodes.length-1;while(j>=i&&!segmentClear(px,py,...nodes[j]))j--;if(j<i)break;const next=nodes[j];if(Math.hypot(next[0]-px,next[1]-py)>.05)result.push(next);[px,py]=next;i=j+1;}
 return result;
}
function heading(dx,dy,old){
 // Small hysteresis prevents left/up flicker on near-diagonal walking.
 return Math.abs(dx)>Math.abs(dy)*1.12?'x':Math.abs(dy)>Math.abs(dx)*1.12?'y':old==='left'||old==='right'?'x':'y';
}
function face(dx,dy,old){return heading(dx,dy,old)==='x'?(dx<0?'left':'right'):(dy<0?'up':'down');}
function advancePath(actor,path,distance){
 let travelled=0;
 while(distance>.001&&path.length){
  const [tx,ty]=path[0],dx=tx-actor.x,dy=ty-actor.y,d=Math.hypot(dx,dy);
  if(d<.001){path.shift();continue;}
  const step=Math.min(distance,d),nx=actor.x+dx/d*step,ny=actor.y+dy/d*step;
  if(!segmentClear(actor.x,actor.y,nx,ny)){path.length=0;break;}
  actor.dir=face(dx,dy,actor.dir);actor.x=nx;actor.y=ny;travelled+=step;distance-=step;
  if(step>=d-.001){actor.x=tx;actor.y=ty;path.shift();}
 }
 return travelled;
}
// Six visitors sit at three tables; only two characters circulate.
const patrols=[
 {key:'boy',skin:'clara',hair:'loiro',texture:'liso',outfit:'laranja',points:[[250,107],[248,174],[378,165],[344,122]],speed:33},
 {key:'boy',skin:'media',hair:'castanho',texture:'liso',outfit:'azul',points:[[173,358],[172,398],[320,398],[460,398],[480,324],[200,329]],speed:38}
];
const seatedSpecs=[
 {key:'girl',skin:'morena',hair:'preto',texture:'crespo',outfit:'roxo',x:106,y:212,dir:'down',table:0,side:0},
 {key:'boy',skin:'escura',hair:'preto',texture:'crespo',outfit:'azul',x:106,y:302,dir:'up',table:0,side:1},
 {key:'girl',skin:'media',hair:'castanho',texture:'liso',outfit:'verde',x:286,y:207,dir:'down',table:1,side:0},
 {key:'boy',skin:'clara',hair:'castanho',texture:'liso',outfit:'laranja',x:286,y:299,dir:'up',table:1,side:1},
 {key:'girl',skin:'escura',hair:'preto',texture:'crespo',outfit:'azul',x:410,y:244,dir:'down',table:2,side:0},
 {key:'boy',skin:'morena',hair:'preto',texture:'liso',outfit:'verde',x:410,y:328,dir:'up',table:2,side:1}
];
function makeSeated(spec){return {spec,x:spec.x,y:spec.y,dir:spec.dir,pose:'',seated:true,moving:false,walking:0,blend:0};}
function conversation(r,seconds){
 const cycle=(seconds+r.spec.table*1.37)%6;
 const speaking=(r.spec.side===0&&cycle<1.65)||(r.spec.side===1&&cycle>=3&&cycle<4.65);
 const bob=speaking?Math.sin(seconds*8)*.32:(.5-.5*Math.cos(seconds*2.8))*.18;
 return {speaking,bob};
}
function makePatrol(spec,index){
 const [x,y]=spec.points[0],legs=spec.points.map((pt,i)=>pathBetween(...pt,...spec.points[(i+1)%spec.points.length]));
 return {spec,x,y,dir:'down',pose:'',walking:0,blend:0,leg:0,wait:index*.13,path:legs[0].slice(),legs};
}
function updatePatrol(r,dt){
 if(r.wait>0){r.wait=Math.max(0,r.wait-dt);r.moving=false;return;}
 if(!r.path.length){r.leg=(r.leg+1)%r.legs.length;r.path=r.legs[r.leg].slice();r.wait=.25+(r.leg%3)*.19;r.moving=false;return;}
 const d=advancePath(r,r.path,r.spec.speed*dt);r.moving=d>.001;r.walking+=d/60;
}
const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e;};
const button=(txt,fn,cls='')=>{const e=el('button',txt,cls);e.type='button';e.addEventListener('click',fn);return e;};
const uuid=()=>{if(crypto.randomUUID)return crypto.randomUUID();const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const h=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);};
const money=n=>Number(n).toLocaleString('pt-BR')+' MC';
const alphabet='ABCD';
function sceneArt(){
 const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.imageSmoothingEnabled=false;
 const rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h);};
 const line=(x,y,w,h,col)=>rect(x,y,w,h,col);
 const box=(x,y,w,h,edge,fill)=>{rect(x,y,w,h,edge);rect(x+2,y+2,w-4,h-4,fill);};
 const shadow=(x,y,w,h)=>rect(x+4,y+5,w,h,'#573b2b63');
 const wood=(x,y,w,h)=>{shadow(x,y,w,h);box(x,y,w,h,'#39251b','#9a5933');rect(x+3,y+3,w-6,3,'#e3a86b');rect(x+4,y+h-6,w-8,3,'#653b29');for(let i=8;i<w-6;i+=15)rect(x+i,y+8,8,1,'#c0844e');};
 const plant=(x,y)=>{rect(x-6,y+8,14,10,'#402c23');rect(x-4,y+9,10,7,'#b86b44');rect(x,y,3,12,'#5d7a49');for(const [a,b,d,e] of [[-9,-3,11,5],[-4,-9,9,9],[2,-5,11,6],[-11,2,10,6],[2,2,10,6]]){rect(x+a,y+b,d,e,'#315d40');rect(x+a+1,y+b+1,d-2,2,'#79a45a');}};
 const cup=(x,y,col='#f6e5c4')=>{rect(x,y,9,8,'#4b3125');rect(x+1,y+1,7,5,col);rect(x+2,y+1,5,2,'#5f3e2c');rect(x+8,y+2,3,4,col);rect(x-1,y+8,12,2,'#dbbb88');};
 const book=(x,y,col)=>{rect(x,y,12,9,'#392d23');rect(x+1,y+1,10,7,col);rect(x+5,y+1,1,7,'#e1c69a');};
 const chair=(x,y,col='#527264')=>{shadow(x,y,22,22);box(x,y,22,20,'#3a251c',col);rect(x+3,y+3,16,4,'#a1aa7f');rect(x+4,y+19,3,6,'#36251e');rect(x+15,y+19,3,6,'#36251e');};
 const table=(x,y,w,h)=>{rect(x+7,y+h-3,5,14,'#533524');rect(x+w-12,y+h-3,5,14,'#533524');wood(x,y,w,h);};
 const rug=(x,y,w,h,col)=>{rect(x,y,w,h,'#4b302b');rect(x+3,y+3,w-6,h-6,col);rect(x+7,y+7,w-14,h-14,'#b39770');rect(x+10,y+10,w-20,h-20,col);for(let a=12;a<w-12;a+=12){rect(x+a,y+5,2,5,'#f4c991');rect(x+a,y+h-10,2,5,'#f4c991');}};
 // warm timber floor, cream walls, panelling and bevelled room edges
 rect(0,0,W,H,'#1d302b');rect(10,7,620,417,'#513a2d');rect(16,15,608,63,'#b89060');
 for(let x=18;x<624;x+=32){rect(x,17,1,40,'#cfaa76');rect(x+1,17,1,40,'#9c774f');}
 rect(16,58,608,18,'#514637');rect(17,59,606,3,'#d3b483');rect(18,74,604,5,'#302c24');
 for(let y=79;y<420;y+=14){for(let x=18-((y/14|0)%2)*33;x<622;x+=66){const k=((x*7+y*13)%5+5)%5;rect(Math.max(18,x),y,Math.min(66,622-Math.max(18,x)),14,['#a66d46','#af784d','#ad7349','#ba8051','#b47b50'][k]);rect(Math.max(18,x),y+13,Math.min(66,622-Math.max(18,x)),1,'#6b4733');rect(Math.max(18,x),y+1,1,12,'#79523a');}}
 rect(14,78,4,342,'#3c2d24');rect(622,78,4,342,'#3c2d24');rect(16,419,608,5,'#382b24');
 // facade windows with sunset light, landscape outside
 for(const x of [34,239,410,553]){box(x,23,54,34,'#483b2b','#6ba2a4');rect(x+3,26,48,12,'#94b7b0');rect(x+3,41,48,13,'#73976e');rect(x+15,41,9,13,'#54744c');rect(x+37,36,7,18,'#597e58');rect(x+25,25,3,29,'#59482f');rect(x+2,38,50,2,'#59482f');rect(x+1,55,52,3,'#e8c986');}
 // menu and framed artwork
 box(110,23,110,31,'#3a2d22','#254c42');g.fillStyle='#f9e5ae';g.font='bold 10px monospace';g.fillText('CAFÉ DA VILA',120,36);g.font='7px monospace';g.fillText('BOLO • SUCO • LANCHE',119,47);
 box(310,23,74,31,'#573c29','#e8d6b1');rect(319,31,16,12,'#52786c');rect(339,30,35,2,'#8a6f50');rect(339,35,27,2,'#8a6f50');rect(339,40,32,2,'#8a6f50');
 // reading nook, shelving and cosy couch
 rug(444,79,176,128,'#597b62');wood(453,80,162,89);for(let row=0;row<3;row++){const yy=86+row*25;rect(459,yy,150,19,'#4d382a');for(let i=0;i<13;i++){const col=['#b55c52','#739974','#ddad68','#5c8295','#dbc9a2'][((i*7+row*3)%5)];rect(462+i*11,yy+3+(i%3),7,15-(i%3),col);rect(463+i*11,yy+5+(i%3),5,1,'#edd3a7');}rect(458,yy+20,152,3,'#d89b61');}
 plant(605,181);plant(427,84);
 // counter, pastry case and espresso machine
 rug(22,95,210,81,'#6e8d74');wood(24,99,204,54);rect(29,104,194,18,'#e4ad70');rect(29,123,194,25,'#85512f');for(let i=0;i<7;i++){rect(33+i*26,128,22,18,'#70422d');rect(34+i*26,129,20,2,'#b77a4a');}
 box(37,102,75,19,'#583f2c','#9bc9ca');rect(40,105,69,4,'#e8f6e7');for(let i=0;i<5;i++){rect(43+i*12,112,9,5,'#f0bd75');rect(45+i*12,110,5,3,'#f4e1b3');}box(136,102,36,19,'#46362f','#9da8a0');rect(140,105,28,6,'#dbe4d8');rect(148,113,3,5,'#382e29');cup(178,109);cup(193,109,'#e1a67c');plant(25,88);
 // newspaper table
 wood(286,79,112,20);for(let i=0;i<3;i++){rect(296+i*29,83,24,12,'#ded2b7');rect(299+i*29,85,17,2,'#6f7a62');rect(299+i*29,89,13,1,'#877c63');rect(299+i*29,92,16,1,'#877c63');}
 // café seating
 rug(48,206,134,115,'#aa7157');chair(92,207);chair(92,289);chair(47,249);chair(160,249);table(65,232,99,60);cup(83,244);cup(138,266);book(107,257,'#bc7258');rect(111,248,8,7,'#789c60');
 rug(221,200,141,112,'#597f73');chair(278,195,'#a16a46');chair(278,284,'#a16a46');chair(222,243,'#a16a46');chair(342,243,'#a16a46');table(240,220,103,62);cup(257,235,'#ddc684');cup(320,260);rect(289,245,11,11,'#edc37c');rect(291,247,7,7,'#bd7540');
 // games table with chessboard
 rug(345,242,131,101,'#a2574e');chair(397,236);chair(397,317);table(359,257,100,60);
 for(let y=0;y<8;y++)for(let x=0;x<8;x++)rect(389+x*4,268+y*4,4,4,(x+y)%2?'#66513a':'#f4d6a0');
 for(const [x,y,col] of [[390,269,'#373d38'],[398,269,'#373d38'],[411,293,'#f3e9d4'],[403,293,'#f3e9d4']])rect(x,y,3,3,col);cup(366,269);cup(443,301);
 // sofas and side table
 rug(491,235,130,163,'#b07353');shadow(505,250,108,58);box(505,250,108,58,'#382d28','#668c73');box(513,258,92,21,'#405f50','#94ad87');rect(512,284,93,17,'#577e66');for(let i=0;i<3;i++)rect(516+i*30,283,2,17,'#345644');rect(508,254,8,45,'#b8c1a2');rect(604,254,6,45,'#b8c1a2');wood(507,337,110,47);cup(528,349);book(565,354,'#ae5d52');plant(606,397);
 wood(35,345,85,39);plant(53,352);book(75,358,'#608d8a');cup(99,357);plant(26,401);
 // entrance and welcome mat
 rug(277,388,86,29,'#59796c');rect(297,418,46,6,'#d0b67d');
 return c;
}
function npc(g,x,y,shirt,skin,hair,phase=0){
 const r=(a,b,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x+a),Math.round(y+b),w,h);};
 r(-8,-3,17,4,'#46382d88');r(-6,-11,5,10,'#34433b');r(1,-11,5,10,'#34433b');r(-8,-2,6,3,'#2f2927');r(2,-2,6,3,'#2f2927');
 r(-9,-22,18,12,shirt);r(-10,-20,3,10,skin);r(7,-20,3,10,skin);r(-5,-32,11,10,skin);r(-7,-33,15,5,hair);r(-7,-29,3,7,hair);r(5,-29,3,4,hair);r(-3,-26,2,2,'#372a23');r(3,-26,2,2,'#372a23');r(-1,-23,3,1,'#7e413e');r(-4,-21,8,2,'#e4d4ac');
}
// Called directly from the entrance click, before the dialog enters the top layer.
// In a standalone PWA or unsupported browser, CSS fills the available viewport.
async function prepareFullscreen(){
 const target=document.documentElement,current=()=>document.fullscreenElement||document.webkitFullscreenElement||null;
 const installed=matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches||window.navigator?.standalone===true;
 let owned=false,released=false;
 const lease={get owned(){return owned;},release(){if(released)return;released=true;if(owned&&current()===target){const quit=document.exitFullscreen||document.webkitExitFullscreen;if(quit){try{Promise.resolve(quit.call(document)).catch(()=>{});}catch{}}}owned=false;}};
 if(current()||installed||!target)return lease;
 try{
  if(typeof target.requestFullscreen==='function'&&document.fullscreenEnabled!==false){
   // No await before the request: retain the actual click/tap/keyboard activation.
   await Promise.resolve(target.requestFullscreen({navigationUI:'hide'}));
   owned=current()===target;
  }else if(typeof target.webkitRequestFullscreen==='function'&&document.webkitFullscreenEnabled!==false){
   // Older WebKit may return void; wait for its event before putting the dialog above it.
   await new Promise(resolve=>{
    let timer,done=false;
    const finish=()=>{if(done)return;done=true;clearTimeout(timer);document.removeEventListener?.('webkitfullscreenchange',finish);document.removeEventListener?.('webkitfullscreenerror',finish);resolve();};
    document.addEventListener('webkitfullscreenchange',finish,{once:true});document.addEventListener('webkitfullscreenerror',finish,{once:true});
    timer=setTimeout(finish,650);
    try{const result=target.webkitRequestFullscreen();if(result&&typeof result.then==='function')result.then(finish,finish);else if(current())finish();}catch{finish();}
   });
   owned=current()===target;
  }
 }catch{/* CSS fallback still fills the available screen. */}
 return lease;
}
function mount(o){
 const {root,modal,api,onSnapshot,paintAvatar,paintNpc,exit,nickname,closeButton,controls:sharedControls,fullscreenSession}=o;
 root.replaceChildren();modal.classList.add('cafe-expanded');
 let active=true,frame=0,last=0,walkingTime=0,dir='down',pose='',x=320,y=376,joy={pointerId:null,x:0,y:0,speed:0},joyId=null,busy=false,subview=null,data=null,loadSerial=0,gameGeneration=0,gameCleanup=()=>{},purchasedUntil=0;
 let vx=0,vy=0,walkBlend=0,routeSpeed=0;
 let route=[],routeTarget=null,cameraFollow=true,zoom=0,overview=false;
 const abort=new AbortController(),keys=new Set(),events={signal:abort.signal};
 const base=o.roomArt?.background?null:sceneArt(),avatar=document.createElement('canvas');avatar.width=96;avatar.height=120;
 let background=o.roomArt?.background||null;
 if(!background&&typeof Image==='function'){const photo=new Image();photo.onload=()=>{if(active)background=photo;};photo.onerror=()=>{};photo.src='./images/v24/pv-cafe-v22-5c4881d92109.webp';}
 const residents=[...seatedSpecs.map(makeSeated),...patrols.map(makePatrol)];
 for(const r of residents){r.sprite=document.createElement('canvas');r.sprite.width=96;r.sprite.height=120;}

 const shell=el('section',null,'cafe-shell'),stage=el('div',null,'cafe-stage'),canvas=el('canvas',null,'cafe-map');canvas.width=W;canvas.height=H;canvas.setAttribute('aria-label','Interior do Café da Vila. Use o controle, setas ou botões de destino.');canvas.setAttribute('role','img');
 const controls=el('div',null,'cafe-controls'),joystick=el('div',null,'joystick cafe-joystick');joystick.setAttribute('role','group');joystick.setAttribute('aria-label','Controle de movimento do café');
 const knob=el('span',null,'joystick-knob cafe-knob');joystick.append(knob);
 const nearText=el('strong','Explore o café','cafe-near'),interaction=button('Aproxime-se de um local',()=>{const n=nearest();if(n)openPanel(n.id);},'cafe-main');interaction.disabled=true;
 const controlsRight=el('div',null,'cafe-action-area');controlsRight.append(nearText,interaction);
 controls.append(joystick,controlsRight);
 const destinations=el('nav',null,'cafe-destinations');destinations.setAttribute('aria-label','Destinos do café');destinations.hidden=true;
 const destinationToggle=button('☰ Destinos',()=>{destinations.hidden=!destinations.hidden;destinationToggle.setAttribute('aria-expanded',String(!destinations.hidden));},'cafe-dest-toggle');destinationToggle.setAttribute('aria-expanded','false');
 for(const s of stations)destinations.append(button(s.icon+' '+s.name,()=>{if(busy)return;x=s.x;y=s.y;cameraFollow=true;overview=false;stop();destinations.hidden=true;destinationToggle.setAttribute('aria-expanded','false');openPanel(s.id);}));
 const tools=el('div',null,'cafe-camera-tools');
 const zoomOut=button('−',()=>changeZoom(zoom/1.2));zoomOut.setAttribute('aria-label','Diminuir zoom');
 const zoomIn=button('+',()=>changeZoom(zoom*1.2));zoomIn.setAttribute('aria-label','Aumentar zoom');
 const follow=button('Seguir',()=>{cameraFollow=true;overview=false;zoom=playZoom();resize();});
 const overviewButton=button('Mapa',()=>{cameraFollow=false;overview=true;zoom=fitZoom();resize();camera.x=(W-camera.w)/2;camera.y=(H-camera.h)/2;});
 tools.append(zoomOut,zoomIn,follow,overviewButton);
 const shortcuts=el('div',null,'cafe-shortcuts');shortcuts.append(destinationToggle,destinations);
 const panel=el('section',null,'cafe-panel');panel.hidden=true;
 stage.append(canvas,controls,tools,shortcuts);shell.append(stage,panel);root.append(shell);
 const ctx=canvas.getContext('2d');let camera={x:0,y:0,w:W,h:H};
 const pointers=new Map();let pinchStart=null,dragged=false;
 const on=(node,event,fn,opt={})=>node.addEventListener(event,fn,{...opt,signal:abort.signal});
 const alive=()=>active&&root.contains(shell)&&modal.open;
 function setBusy(v){busy=v;if(closeButton)closeButton.disabled=v;panel.querySelectorAll('button,input').forEach(b=>{if(v){b.dataset.cafePriorDisabled=String(b.disabled);b.disabled=true;}else if(Object.hasOwn(b.dataset,'cafePriorDisabled')){b.disabled=b.dataset.cafePriorDisabled==='true';delete b.dataset.cafePriorDisabled;}});}
 function stop(){vx=vy=routeSpeed=walkBlend=0;keys.clear();route=[];routeTarget=null;pointers.clear();pinchStart=null;dragged=false;if(sharedControls?.reset)sharedControls.reset(joystick,joy);else {Object.assign(joy,{pointerId:null,x:0,y:0,speed:0});knob.style.transform='translate(0,0)';}joyId=null;}
 function centerCamera(dt=null){const tx=camera.w>=W?(W-camera.w)/2:Math.max(0,Math.min(W-camera.w,x-camera.w/2)),ty=camera.h>=H?(H-camera.h)/2:Math.max(0,Math.min(H-camera.h,y-camera.h/2));const f=dt===null?1:1-Math.exp(-dt*16);camera.x+=(tx-camera.x)*f;camera.y+=(ty-camera.y)*f;if(Math.abs(tx-camera.x)<.02)camera.x=tx;if(Math.abs(ty-camera.y)<.02)camera.y=ty;}
 function boundCamera(){camera.x=camera.w>=W?(W-camera.w)/2:Math.max(0,Math.min(W-camera.w,camera.x));camera.y=camera.h>=H?(H-camera.h)/2:Math.max(0,Math.min(H-camera.h,camera.y));}
 function dimensions(){return [Math.max(1,stage.clientWidth||640),Math.max(1,stage.clientHeight||432)];}
 function fitZoom(){const [w,h]=dimensions();return Math.min(w/W,h/H);}
 function coverZoom(){const [w,h]=dimensions();return Math.max(w/W,h/H);}
 function maxZoom(){return Math.max(coverZoom()*2.4,1.7);}
 function playZoom(){return Math.min(maxZoom(),Math.max(coverZoom(),fitZoom()*1.28));}
 function changeZoom(next,screenX=null,screenY=null){const [w,h]=dimensions(),sx=screenX??w/2,sy=screenY??h/2;const worldX=camera.x+sx/w*camera.w,worldY=camera.y+sy/h*camera.h;overview=false;cameraFollow=false;zoom=Math.max(coverZoom(),Math.min(maxZoom(),next));resize();camera.x=worldX-sx/w*camera.w;camera.y=worldY-sy/h*camera.h;boundCamera();}

 function nearest(){const n=stations.map(s=>[s,Math.hypot(s.x-x,s.y-y)]).sort((a,b)=>a[1]-b[1])[0];return n&&n[1]<=43?n[0]:null;}
 function resize(){if(subview)return;const [w,h]=dimensions();if(!zoom)zoom=playZoom();zoom=overview?fitZoom():Math.max(coverZoom(),Math.min(maxZoom(),zoom));const logicalW=Math.max(1,Math.round(w/zoom)),logicalH=Math.max(1,Math.round(h/zoom));const rasterW=Math.round(logicalW*RENDER_SCALE),rasterH=Math.round(logicalH*RENDER_SCALE);if(canvas.width!==rasterW)canvas.width=rasterW;if(canvas.height!==rasterH)canvas.height=rasterH;camera.w=logicalW;camera.h=logicalH;if(cameraFollow)centerCamera();else boundCamera();zoomIn.disabled=zoom>=maxZoom()-.01;zoomOut.disabled=!overview&&zoom<=coverZoom()+.01;follow.setAttribute('aria-pressed',String(cameraFollow));}

 const ro=new ResizeObserver(()=>{if(!subview)resize();});ro.observe(stage);resize();
 on(document,'fullscreenchange',resize);on(document,'webkitfullscreenchange',resize);on(window,'resize',resize);
 function moveVector(){if(joy.speed>0){const n=Math.hypot(joy.x,joy.y);if(n)return [joy.x/n*joy.speed,joy.y/n*joy.speed];}let a=0,b=0;if(keys.has('arrowleft')||keys.has('a'))a--;if(keys.has('arrowright')||keys.has('d'))a++;if(keys.has('arrowup')||keys.has('w'))b--;if(keys.has('arrowdown')||keys.has('s'))b++;const n=Math.hypot(a,b);return n>1?[a/n,b/n]:[a,b];}
 // Tap-walking shares the obstacle map used by the NPCs.
 function walkRouteTo(tx,ty){
  vx=vy=routeSpeed=0;route=pathBetween(x,y,tx,ty);routeTarget=route.at(-1)||null;
  if(route.length){cameraFollow=true;if(overview){overview=false;zoom=playZoom();resize();}}
 }
 function point(e){const r=stage.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];}
 function worldPoint(p){const [w,h]=dimensions();return [camera.x+p[0]/w*camera.w,camera.y+p[1]/h*camera.h];}
 function pinch(){const pts=[...pointers.values()].map(v=>v.point);return pts.length===2?{mid:[(pts[0][0]+pts[1][0])/2,(pts[0][1]+pts[1][1])/2],dist:Math.hypot(pts[0][0]-pts[1][0],pts[0][1]-pts[1][1])}:null;}

 function paint(t){
  if(!alive())return;
  const dt=last?Math.max(0,Math.min(.05,(t-last)/1000)):1/60;last=t;
  if(!subview){
   const [a,b]=moveVector(),input=Math.hypot(a,b)>.05,ox=x,oy=y;
   if(input){route=[];routeTarget=null;routeSpeed=0;cameraFollow=true;if(overview){overview=false;zoom=playZoom();resize();}}
   if(route.length&&!input){
    routeSpeed+=(SPEED-routeSpeed)*(1-Math.exp(-dt*18));
    const actor={x,y,dir};const end=route.at(-1),remaining=Math.hypot(end[0]-x,end[1]-y);
    advancePath(actor,route,Math.min(routeSpeed,Math.max(18,remaining*7))*dt);({x,y,dir}=actor);
    if(!route.length){routeTarget=null;routeSpeed=0;}
   }else{
    const f=1-Math.exp(-dt*(input?22:32));vx+=(a*SPEED-vx)*f;vy+=(b*SPEED-vy)*f;
    if(!input&&Math.hypot(vx,vy)<.5)vx=vy=0;
    const dx=vx*dt,dy=vy*dt;
    if(segmentClear(x,y,x+dx,y))x+=dx;else vx=0;
    if(segmentClear(x,y,x,y+dy))y+=dy;else vy=0;
    if(Math.hypot(x-ox,y-oy)>.01)dir=face(x-ox,y-oy,dir);
   }
   const moved=Math.hypot(x-ox,y-oy),moving=moved>.012;walkingTime+=moved/SPEED;
   walkBlend+=(Math.min(1,moved/(Math.max(dt,.001)*SPEED))-walkBlend)*(1-Math.exp(-dt*18));
   if(cameraFollow)centerCamera(dt);
   for(const r of residents){if(r.seated)continue;updatePatrol(r,dt);r.blend+=((r.moving?1:0)-r.blend)*(1-Math.exp(-dt*15));}
   ctx.imageSmoothingEnabled=false;ctx.fillStyle='#182e25';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.save();ctx.scale(canvas.width/camera.w,canvas.height/camera.h);ctx.translate(-camera.x,-camera.y);ctx.drawImage(background||base,0,0,W,H);

   // steam on the counter / tables
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches){ctx.fillStyle='#fff1d6a3';for(const [sx,sy] of [[150,86],[195,105],[87,235],[321,259],[532,342]])for(let k=0;k<3;k++){const f=(t/420+k)%3;ctx.fillRect(Math.round(sx+Math.sin(t/320+k)*2),Math.round(sy-3-f*5),2,3);}}
   for(const s of stations){const close=Math.hypot(s.x-x,s.y-y)<=43;ctx.fillStyle=close?'#f7d36d':'#f4e1af';ctx.fillRect(s.x-3,s.y-3,7,7);ctx.fillStyle='#386447';ctx.fillRect(s.x-1,s.y-1,3,3);if(close){ctx.fillStyle='#182f26';ctx.fillRect(s.x-3,s.y-19,7,12);ctx.fillStyle='#ffdf89';ctx.fillRect(s.x-1,s.y-17,3,7);ctx.fillRect(s.x-1,s.y-8,3,2);}}
   if(routeTarget){ctx.strokeStyle='#f9db8b';ctx.lineWidth=2;ctx.strokeRect(routeTarget[0]-5,routeTarget[1]-5,10,10);}

   // The source art is kept pixel-sharp. Subpixel positions and continuous
   // bobbing replace the old rounded motion and abrupt up/down bounce.
   const horizontal=d=>d==='left'||d==='right';
   pose=paintAvatar(avatar,dir,walkingTime,moving&&horizontal(dir),pose);
   const actors=residents.map(r=>({r,px:r.x,py:r.y}));actors.push({r:null,px:x,py:y});actors.sort((a,b)=>a.py-b.py);
   const bubbles=[];
   const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
   for(const {r,px,py} of actors){
    if(r?.seated){
     const {speaking,bob}=conversation(r,t/1000),lift=reduced?0:bob;
     if(paintNpc)r.pose=paintNpc(r.sprite,r.dir,0,false,r.pose,r.spec);
     // A seated upper body sits on the existing painted chair, not on the tabletop.
     ctx.fillStyle='#38281b66';ctx.fillRect(px-9,py-3,18,5);
     if(paintNpc&&r.pose)ctx.drawImage(r.sprite,0,0,96,91,px-13,py-26-lift,26,25);
     else{
      ctx.fillStyle='#3f302b';ctx.fillRect(px-7,py-25,14,13);
      ctx.fillStyle='#bd926e';ctx.fillRect(px-5,py-22,10,9);
      ctx.fillStyle=['#78598e','#426c86','#577a52'][r.spec.table];ctx.fillRect(px-9,py-13,18,13);
     }
     if(speaking){bubbles.push({x:px+(r.spec.side===0?13:-13),y:py-32-lift});}
     continue;
    }
    const d=r?r.dir:dir,time=r?r.walking:walkingTime,blend=r?r.blend:walkBlend;
    const phase=time*9*Math.PI/2,bob=(.5-.5*Math.cos(phase*2))*.85*blend;
    ctx.fillStyle='#30251b88';ctx.fillRect(px-9,py-3,18,5);
    if(r&&paintNpc){r.pose=paintNpc(r.sprite,d,time,!!r.moving&&horizontal(d),r.pose,r.spec);}
    if(!r||paintNpc){
     const sprite=r?r.sprite:avatar;
     if(horizontal(d)||blend<.06){ctx.drawImage(sprite,px-13,py-32-bob,26,32);}
     else{
      // Front/back: alternating subtle foot lift; preserve face, hair and clothes.
      const top=95,half=48,scaleX=26/96,scaleY=32/120,shift=Math.sin(phase)*.8*blend;
      ctx.drawImage(sprite,0,0,96,top,px-13,py-32-bob,26,top*scaleY);
      ctx.drawImage(sprite,0,top,half,120-top,px-13,py-32+top*scaleY-bob-Math.max(0,shift),half*scaleX,(120-top)*scaleY);
      ctx.drawImage(sprite,half,top,half,120-top,px,py-32+top*scaleY-bob-Math.max(0,-shift),half*scaleX,(120-top)*scaleY);
     }
    }else npc(ctx,px,py-bob,'#688d99','#c68f65','#433327');
   }

   // Small alternating speech bubbles show quiet conversation (not real player chat).
   for(const b of bubbles){ctx.fillStyle='#382c21';ctx.fillRect(b.x-2,b.y-2,20,12);ctx.fillRect(b.x+2,b.y+10,4,3);ctx.fillStyle='#fff0c7';ctx.fillRect(b.x,b.y,16,8);ctx.fillRect(b.x+3,b.y+8,3,3);ctx.fillStyle='#6a5c42';for(let i=0;i<3;i++)ctx.fillRect(b.x+3+i*4,b.y+3,2,2);}
   if(purchasedUntil>t){ctx.fillStyle='#edcf8e';ctx.fillRect(Math.round(x)+10,Math.round(y)-25,8,8);ctx.fillStyle='#62402a';ctx.fillRect(Math.round(x)+11,Math.round(y)-24,6,2);}
   ctx.restore();
   const n=nearest();const name=n?n.name:'Explore o café';if(nearText.textContent!==name)nearText.textContent=name;interaction.disabled=!n||busy;interaction.textContent=n?'Interagir · '+n.name:'Aproxime-se de um local';
  }
  frame=requestAnimationFrame(paint);
 }
 function joystickMove(e){if(sharedControls?.read){sharedControls.read(joystick,joy,e);return;}const b=joystick.getBoundingClientRect(),cx=b.left+b.width/2,cy=b.top+b.height/2;let a=e.clientX-cx,c=e.clientY-cy;const m=b.width*.28,n=Math.hypot(a,c),dead=m*.18;joy.x=a;joy.y=c;joy.speed=Math.max(0,(Math.min(n,m)-dead)/(m-dead));if(n>m){a*=m/n;c*=m/n;}knob.style.transform='translate('+a+'px,'+c+'px)';}
 if(sharedControls?.install)sharedControls.install(joystick,stage,'cafe',()=>alive()&&!subview&&joyId===null&&!pointers.size,events);

 on(joystick,'pointerdown',e=>{e.stopPropagation?.();if(subview||joyId!==null||pointers.size||(e.button!==undefined&&e.button!==0))return;e.preventDefault();route=[];routeTarget=null;joyId=e.pointerId;joy.pointerId=e.pointerId;joystick.setPointerCapture(e.pointerId);joystick.classList.add('active');cameraFollow=true;joystickMove(e);});
 on(joystick,'pointermove',e=>{if(joyId===e.pointerId)joystickMove(e);});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])on(joystick,ev,e=>{if(joyId===e.pointerId){joyId=null;if(sharedControls?.reset)sharedControls.reset(joystick,joy);else{Object.assign(joy,{pointerId:null,x:0,y:0,speed:0});knob.style.transform='translate(0,0)';joystick.classList.remove('active');}}});
 on(canvas,'pointerdown',e=>{if(subview||joyId!==null||pointers.size>=2)return;e.preventDefault();const p=point(e);pointers.set(e.pointerId,{point:p,start:p});canvas.setPointerCapture?.(e.pointerId);dragged=false;if(pointers.size===2){dragged=true;pinchStart=pinch();route=[];routeTarget=null;}});
 on(canvas,'pointermove',e=>{const item=pointers.get(e.pointerId);if(!item)return;const old=item.point;item.point=point(e);if(pointers.size===2){const next=pinch();if(pinchStart&&pinchStart.dist>0){const [w,h]=dimensions();changeZoom(zoom*next.dist/pinchStart.dist,pinchStart.mid[0],pinchStart.mid[1]);camera.x-=(next.mid[0]-pinchStart.mid[0])/w*camera.w;camera.y-=(next.mid[1]-pinchStart.mid[1])/h*camera.h;boundCamera();}pinchStart=next;dragged=true;return;}if(!dragged&&Math.hypot(item.point[0]-item.start[0],item.point[1]-item.start[1])<7)return;dragged=true;cameraFollow=false;const [w,h]=dimensions();camera.x-=(item.point[0]-old[0])/w*camera.w;camera.y-=(item.point[1]-old[1])/h*camera.h;boundCamera();});
 on(canvas,'pointerup',e=>{const item=pointers.get(e.pointerId);if(!item)return;const wasSingle=pointers.size===1;pointers.delete(e.pointerId);pinchStart=null;if(wasSingle&&!dragged){const [tx,ty]=worldPoint(point(e));if(tx>=0&&tx<=W&&ty>=0&&ty<=H)walkRouteTo(tx,ty);}if(!pointers.size)dragged=false;});
 for(const ev of ['pointercancel','lostpointercapture'])on(canvas,ev,e=>{pointers.delete(e.pointerId);pinchStart=null;if(!pointers.size)dragged=false;});
 on(canvas,'wheel',e=>{if(subview)return;e.preventDefault();const [px,py]=point(e);changeZoom(zoom*Math.exp(-e.deltaY*.0015),px,py);},{passive:false});

 on(window,'keydown',e=>{if(!alive()||subview||e.target?.closest?.('.joystick-grip'))return;const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d'].includes(k)){e.preventDefault();e.stopPropagation();route=[];routeTarget=null;routeSpeed=0;keys.add(k);}else if(k==='enter'&&e.target===document.body&&nearest()){e.preventDefault();openPanel(nearest().id);}}, {capture:true});
 on(window,'keyup',e=>keys.delete(e.key.toLowerCase()),{capture:true});on(window,'blur',stop);on(document,'visibilitychange',stop);
 const pendingKey='pv-cafe-buy-v21:'+String(nickname||'aluno');
 let pendingBuy=null;try{const p=JSON.parse(sessionStorage.getItem(pendingKey));if(p&&typeof p.request_id==='string'&&typeof p.product_id==='string'&&Number.isInteger(p.price))pendingBuy=p;}catch{}
 function setPending(v){pendingBuy=v;try{if(v)sessionStorage.setItem(pendingKey,JSON.stringify(v));else sessionStorage.removeItem(pendingKey);}catch{}}
 function showScene(){if(busy)return;gameCleanup();gameCleanup=()=>{};gameGeneration++;subview=null;panel.hidden=true;panel.replaceChildren();stage.hidden=controls.hidden=false;destinations.hidden=true;destinationToggle.setAttribute('aria-expanded','false');resize();stop();}
 function header(title){gameCleanup();gameCleanup=()=>{};gameGeneration++;panel.replaceChildren();const h=el('div',null,'cafe-panel-head');h.append(el('h2',title),button('← Voltar ao café',showScene));panel.append(h);}
 function notice(text,cls='cafe-notice'){const n=el('p',text,cls);n.setAttribute('role','status');panel.append(n);return n;}
 async function refresh(){const token=++loadSerial;const result=await api('open',{});if(!alive()||token!==loadSerial)return null;data=result;if(result.snapshot)onSnapshot(result.snapshot);return result;}
 async function openPanel(id){if(!alive()||busy)return;stop();subview=id;stage.hidden=controls.hidden=destinations.hidden=true;destinationToggle.setAttribute('aria-expanded','false');panel.hidden=false;header(stations.find(s=>s.id===id)?.name||'Café da Vila');
  if(id==='games'){renderGames();return;}
  notice('Carregando…');try{const v=await refresh();if(!v||subview!==id)return;renderPanel(id);}catch(e){if(alive()&&subview===id){header(stations.find(s=>s.id===id)?.name||'Café da Vila');notice(e.message||'Não foi possível carregar.');panel.append(button('Tentar novamente',()=>openPanel(id),'cafe-main'));}}
 }
 function renderPanel(id){if(id==='counter')renderCounter();else if(id==='riddle')renderRiddle();else renderContent(id);}
 const art={suco:'🥤',chocolate:'☕',bolo:'🍰',lanche:'🥪'};
 function renderCounter(msg=''){header('Cardápio');panel.append(el('p','Escolha um lanche virtual. Cada compra sai do seu saldo em Merit Coins; não altera créditos, fichas ou contas.'));
  if(msg)notice(msg,'cafe-success');
  const error=notice('');error.hidden=true;
  const productGrid=el('div',null,'cafe-products');
  if(pendingBuy){const pendingNotice=el('p','Uma compra anterior não foi confirmada na tela. Consulte a mesma operação antes de fazer outra.','cafe-notice');panel.append(pendingNotice,button('Verificar compra de '+money(pendingBuy.price),()=>submitBuy(pendingBuy,error),'cafe-main'));}
  for(const p of data.products||[]){const item=el('article',null,'cafe-product'),icon=el('span',art[p.id]||'☕','cafe-product-icon'),buy=button('Comprar · '+money(p.price),()=>confirmBuy(p,error),'cafe-main');buy.disabled=!!pendingBuy;item.append(icon,el('h3',p.name),buy);productGrid.append(item);}
  if(!data.products?.length)productGrid.append(el('p','O cardápio está temporariamente vazio.'));
  panel.append(productGrid);
 }
 function confirmBuy(p){if(busy||pendingBuy)return;header('Confirmar compra');panel.append(el('p','Você quer consumir '+p.name+' por '+money(p.price)+'?','cafe-question'),button('Confirmar · '+money(p.price),()=>{const q={request_id:uuid(),product_id:p.id,price:p.price};setPending(q);submitBuy(q,error);},'cafe-main'),button('Cancelar',()=>renderCounter()));const error=notice('');error.hidden=true;}
 async function submitBuy(q,error){if(busy)return;setBusy(true);error.hidden=false;error.textContent='Confirmando compra…';try{
  const result=await api('buy',q);if(!alive())return;setPending(null);if(result.snapshot)onSnapshot(result.snapshot);purchasedUntil=performance.now()+12000;setBusy(false);renderCounter('Compra realizada: '+result.receipt.name+' · '+money(result.receipt.price)+'. Bom apetite!');
 }catch(e){if(!alive())return;setBusy(false);if(Number(e.status)>=400&&Number(e.status)<500&&Number(e.status)!==408&&Number(e.status)!==429){setPending(null);renderCounter();notice(e.message||'Compra não realizada.');panel.append(button('Atualizar cardápio',()=>openPanel('counter')));}else{renderCounter();notice('Não foi possível confirmar a compra. Use Verificar compra para consultar a mesma operação, sem cobrança duplicada.');}}finally{if(alive())setBusy(false);}}
 function renderRiddle(){header('Seu Antônio · Enigma do dia');panel.append(el('p','“Olá! Vamos exercitar a mente? Um enigma por dia, valendo 1 Merit Coin.”','cafe-quote'));const r=data.riddle;
  if(!r){notice('Nenhum enigma disponível hoje.');return;}
  panel.append(el('small','Dia '+data.day.split('-').reverse().join('/')),el('h3',r.title),el('p',r.prompt,'cafe-question'));
  const choices=el('fieldset',null,'cafe-choices');choices.append(el('legend','Escolha uma alternativa'));
  let selected=null;const submit=button('Confirmar resposta',async()=>{if(busy||selected===null)return;setBusy(true);try{const v=await api('answer',{day:data.day,riddle_id:r.id,choice:selected});if(!alive())return;data=v;if(v.snapshot)onSnapshot(v.snapshot);setBusy(false);renderRiddle();}catch(e){if(alive()){setBusy(false);notice(e.message||'Não foi possível confirmar. Atualize.');panel.append(button('Atualizar enigma',()=>openPanel('riddle')));}}finally{if(alive())setBusy(false);}},'cafe-main');submit.disabled=true;
  r.choices.forEach((c,i)=>{const l=el('label',null,'cafe-option'),input=el('input');input.type='radio';input.name='cafe-riddle';input.value=i;input.disabled=!!r.answer;input.checked=r.answer?.choice===i;input.addEventListener('change',()=>{selected=i;submit.disabled=false;});l.append(input,el('span',alphabet[i]+') '+c));if(r.answer&&i===r.answer.correct_choice)l.classList.add('right');if(r.answer&&!r.answer.correct&&i===r.answer.choice)l.classList.add('wrong');choices.append(l);});
  panel.append(choices);if(r.answer){notice(r.answer.correct?'Resposta correta! +1 Merit Coin.':'A resposta correta é '+alphabet[r.answer.correct_choice]+'.',r.answer.correct?'cafe-success':'cafe-notice');panel.append(el('p',r.answer.explanation,'cafe-question'),el('p','Volte amanhã para um novo enigma.'));}else panel.append(submit);
 }
 function renderContent(kind){header(kind==='jornal'?'Jornal da Vila':'Cantinho da leitura');const entries=(data.content||[]).filter(c=>c.kind===kind),list=el('div',null,'cafe-articles');
  for(const c of entries){const card=el('article',null,'cafe-article');card.append(el('h3',c.title),el('p',c.body.length>145?c.body.slice(0,145)+'…':c.body),button('Ler',()=>{header(c.title);panel.append(el('p',c.body,'cafe-reading'),button('← Voltar aos textos',()=>renderContent(kind)));}));list.append(card);}
  if(!entries.length)list.append(el('p','Ainda não há textos publicados.'));panel.append(list);
 }
 function renderGames(){header('Mesa de jogos');panel.append(el('p','Jogos gratuitos para diversão. Não gastam fichas nem concedem moedas.'));const grid=el('div',null,'cafe-game-menu');for(const [name,ico,fn] of [['Jogo da velha','✕ ○',ticTacToe],['Memória','◆ ◇',memory],['Damas','♟',checkers]]){const b=button('',()=>{header(name);panel.append(button('← Escolher outro jogo',renderGames));fn();},'cafe-game-tile');b.append(el('span',ico),el('strong',name));grid.append(b);}panel.append(grid);}
 function ticTacToe(){const field=el('div',null,'cafe-tic'),status=notice('Sua vez: X');let board=Array(9).fill(''),end=false;
  const win=(b,p)=>[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]].some(l=>l.every(i=>b[i]===p));
  function result(){if(win(board,'X')){end=true;status.textContent='Você venceu!';}else if(win(board,'O')){end=true;status.textContent='O computador venceu.';}else if(board.every(Boolean)){end=true;status.textContent='Empate!';}return end;}
  function draw(){field.replaceChildren();board.forEach((v,i)=>{const b=button(v||' ',()=>{if(end||board[i])return;board[i]='X';if(!result()){const free=board.map((v,i)=>v?-1:i).filter(i=>i>=0);function critical(p){return free.find(i=>{const b=[...board];b[i]=p;return win(b,p);});}const target=critical('O')??critical('X')??(free.includes(4)?4:free[Math.floor(Math.random()*free.length)]);board[target]='O';result();}draw();},'cafe-cell');b.disabled=end||!!v;b.setAttribute('aria-label','Casa '+(i+1)+(v?' '+v:' livre'));field.append(b);});}
  panel.append(field,button('Nova partida',()=>{board=Array(9).fill('');end=false;status.textContent='Sua vez: X';draw();}));draw();
 }
 function memory(){const icons=['🍰','☕','📚','🍎','🌻','🎲'];let deck=[],shown=[],matched=new Set(),moves=0,locked=false,timer=0;const field=el('div',null,'cafe-memory'),status=notice('Encontre os seis pares.');
  function start(){clearTimeout(timer);deck=[...icons,...icons];for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];}shown=[];matched=new Set();moves=0;locked=false;draw();}
  function draw(){field.replaceChildren();status.textContent=matched.size===12?'Parabéns! '+moves+' jogadas.':'Pares: '+matched.size/2+' de 6 · Jogadas: '+moves;deck.forEach((v,i)=>{const visible=shown.includes(i)||matched.has(i);const b=button(visible?v:'?',()=>{if(locked||visible)return;shown.push(i);if(shown.length===2){moves++;if(deck[shown[0]]===deck[shown[1]]){shown.forEach(x=>matched.add(x));shown=[];}else{locked=true;timer=setTimeout(()=>{shown=[];locked=false;draw();},850);}}draw();},'cafe-cell');b.disabled=locked||visible;b.setAttribute('aria-label',visible?v:'Carta fechada '+(i+1));field.append(b);});}
  gameCleanup=()=>clearTimeout(timer);panel.append(field,button('Nova partida',start));start();
 }
 function checkers(){const grid=el('div',null,'cafe-damas'),status=notice('Sua vez. Você joga com as peças claras.');panel.append(el('p','Damas simplificadas: mova na diagonal. Capturas são obrigatórias, inclusive para trás. A dama move uma casa na diagonal. Você enfrenta o computador.'));
  let board,turn=1,selected=null,chain=null,end=false,quiet=0,timer=0;
  const valid=(p,s)=>{const list=[];for(let i=0;i<64;i++)if(Math.sign(p[i])===s)list.push(...draughtMoves(p,i));const cap=list.filter(m=>m.captured!==null);return cap.length?cap:list;};
  function start(){clearTimeout(timer);board=initialDraughts();turn=1;selected=chain=null;end=false;quiet=0;render();}
  function finishMove(m){const v=board[m.from];board[m.from]=0;board[m.to]=v;if(m.captured!==null){board[m.captured]=0;quiet=0;}else quiet++;const row=Math.floor(m.to/8);const promoted=(v===1&&row===0)||(v===-1&&row===7);if(promoted)board[m.to]=v*2;
   if(m.captured!==null&&!promoted&&draughtMoves(board,m.to).some(a=>a.captured!==null)){chain=selected=m.to;render();if(turn<0)timer=setTimeout(cpu,300);return;}
   selected=chain=null;turn=-turn;if(!valid(board,turn).length){end=true;status.textContent=turn===-1?'Você venceu!':'O computador venceu.';}else if(quiet>=80){end=true;status.textContent='Empate: muitas jogadas sem captura.';}render();if(!end&&turn<0)timer=setTimeout(cpu,350);
  }
  function cpu(){if(end||turn!==-1)return;const moves=chain!==null?draughtMoves(board,chain).filter(m=>m.captured!==null):valid(board,-1);if(!moves.length){end=true;render();return;}moves.sort((a,b)=>((b.captured!==null)?1:0)-((a.captured!==null)?1:0));finishMove(moves[Math.floor(Math.random()*moves.length)]);}
  function render(){grid.replaceChildren();const moves=chain!==null?draughtMoves(board,chain).filter(m=>m.captured!==null):valid(board,turn);if(!end)status.textContent=turn===1?(chain!==null?'Continue a captura.':'Sua vez'+(moves.some(m=>m.captured!==null)?' — captura obrigatória.':'.')):'Vez do computador…';
   for(let i=0;i<64;i++){const dark=(Math.floor(i/8)+i%8)%2===1,b=button('',()=>{if(end||turn!==1||!dark)return;const m=moves.find(m=>m.from===selected&&m.to===i);if(m){finishMove(m);return;}if(chain===null&&moves.some(m=>m.from===i)){selected=i;render();}},'cafe-square '+(dark?'dark':'light'));b.setAttribute('aria-label','Casa '+(i+1)+(board[i]?' peça '+(board[i]>0?'clara':'escura'):' livre'));if(board[i]){const p=el('span',Math.abs(board[i])===2?'♛':'','cafe-piece '+(board[i]>0?'human':'cpu'));b.append(p);}if(i===selected)b.classList.add('selected');if(moves.some(m=>m.from===selected&&m.to===i))b.classList.add('target');b.disabled=!dark||turn!==1||end;grid.append(b);}}
  gameCleanup=()=>clearTimeout(timer);panel.append(grid,button('Nova partida',start));start();
 }
 frame=requestAnimationFrame(paint);
 return {dispose(){if(!active)return;active=false;stop();gameCleanup();cancelAnimationFrame(frame);abort.abort();ro.disconnect();fullscreenSession?.release();modal.classList.remove('cafe-expanded');if(closeButton)closeButton.disabled=false;},get busy(){return busy;},get position(){return [x,y];},get npcPositions(){return residents.map(r=>({x:r.x,y:r.y,dir:r.dir,moving:!!r.moving,seated:!!r.seated}));}};
}
function initialDraughts(){return Array.from({length:64},(_,i)=>{const y=Math.floor(i/8),x=i%8;return (x+y)%2?(y<3?-1:y>4?1:0):0;});}
function draughtMoves(board,i){const p=board[i];if(!p)return [];const x=i%8,y=Math.floor(i/8),side=Math.sign(p),out=[];for(const dy of [-1,1])for(const dx of [-1,1]){const xx=x+dx,yy=y+dy;if(xx<0||xx>7||yy<0||yy>7)continue;const j=yy*8+xx;if(!board[j]&&(Math.abs(p)===2||dy===-side))out.push({from:i,to:j,captured:null});else if(board[j]&&Math.sign(board[j])!==side){const a=x+dx*2,b=y+dy*2;if(a>=0&&a<=7&&b>=0&&b<=7&&!board[b*8+a])out.push({from:i,to:b*8+a,captured:j});}}return out;}
/* Administration: only teacher-authenticated RPC, no direct table access. */
const adminState=new WeakMap();
function mountAdmin(root,api){
 let existing=adminState.get(root);if(existing){existing.load();return;}
 let model=null,seq=0,busy=false,riddleId=null,contentId=null;
 root.replaceChildren();const note=el('p','Carregando…','cafe-admin-status');note.setAttribute('role','status');root.append(note);
 const sections=el('div',null,'cafe-admin-grid'),products=el('section',null,'cafe-admin-box'),riddle=el('section',null,'cafe-admin-box'),content=el('section',null,'cafe-admin-box');
 sections.append(products,riddle,content);root.append(sections);
 function label(parent,name,type='input',max=160){const l=el('label',name),i=el(type);if(type==='input')i.type='text';if(type!=='select')i.maxLength=max;i.required=true;l.append(i);parent.append(l);return i;}
 function checkbox(parent,name,checked=true){const l=el('label',null,'cafe-admin-check'),i=el('input');i.type='checkbox';i.checked=checked;l.append(i,el('span',name));parent.append(l);return i;}
 function status(t){note.textContent=t;}
 async function save(action,payload,onSuccess){if(busy)return;busy=true;const all=[...root.querySelectorAll('button')].map(b=>[b,b.disabled]);all.forEach(([b])=>b.disabled=true);status('Salvando…');try{await api(action,payload);onSuccess?.();await load();status('Alteração salva.');}catch(e){status(e.message||'Não foi possível salvar.');}finally{busy=false;all.forEach(([b,d])=>b.disabled=d);}}
 function renderProducts(){products.replaceChildren(el('h3','Cardápio'));for(const p of model.products||[]){const row=el('form',null,'cafe-admin-product');row.append(el('strong',p.name));const n=label(row,'Preço (MC)');n.type='number';n.min=1;n.max=1000;n.step=1;n.value=p.price;const active=checkbox(row,'Disponível no café',p.active);const submit=el('button','Salvar preço','primary');submit.type='submit';row.append(submit);row.addEventListener('submit',e=>{e.preventDefault();save('admin_product',{id:p.id,price:Number(n.value),active:active.checked});});products.append(row);}}
 const rf=el('form',null,'cafe-admin-form'),rl=el('div',null,'cafe-admin-list');riddle.append(el('h3','Enigmas diários'),el('p','Uma tentativa por dia. A rotação é automática; enigmas publicados ficam protegidos.'));
 const rt=label(rf,'Título','input',120),rp=label(rf,'Enunciado','textarea',2000),opts=Array.from({length:4},(_,i)=>label(rf,'Alternativa '+alphabet[i],'textarea',1000)),key=label(rf,'Gabarito','select');key.append(new Option('Escolher',''));for(let i=0;i<4;i++)key.append(new Option(alphabet[i],String(i)));const re=label(rf,'Explicação','textarea',2000);const rs=el('button','Salvar enigma','primary');rs.type='submit';rf.append(rs,button('Novo enigma',()=>fillRiddle()));riddle.append(rf,rl);
 function fillRiddle(r=null,copy=false){riddleId=r&&!copy?r.id:null;rt.value=r?.title||'';rp.value=r?.prompt||'';opts.forEach((i,n)=>i.value=r?.choices?.[n]||'');key.value=r?String(r.correct):'';re.value=r?.explanation||'';}
 rf.addEventListener('submit',e=>{e.preventDefault();const choices=opts.map(x=>x.value.trim());if(key.value===''||new Set(choices.map(s=>s.toLowerCase())).size!==4||choices.some(x=>!x)){status('Preencha quatro alternativas diferentes e escolha o gabarito.');return;}save('admin_riddle',{id:riddleId,title:rt.value.trim(),prompt:rp.value.trim(),choices,correct:Number(key.value),explanation:re.value.trim()},()=>fillRiddle());});
 const cf=el('form',null,'cafe-admin-form'),cl=el('div',null,'cafe-admin-list');content.append(el('h3','Jornal e Clube de leitura'));
 const ck=label(cf,'Categoria','select');ck.append(new Option('Jornal da Vila','jornal'),new Option('Clube de leitura','leitura'));const ct=label(cf,'Título','input',160),cb=label(cf,'Texto','textarea',10000),ca=checkbox(cf,'Publicado',true);const cs=el('button','Salvar texto','primary');cs.type='submit';cf.append(cs,button('Novo texto',()=>fillContent()));content.append(cf,cl);
 function fillContent(c=null){contentId=c?.id??null;ck.value=c?.kind||'jornal';ct.value=c?.title||'';cb.value=c?.body||'';ca.checked=c?.active??true;}
 cf.addEventListener('submit',e=>{e.preventDefault();save('admin_content',{id:contentId,kind:ck.value,title:ct.value.trim(),body:cb.value.trim(),active:ca.checked},()=>fillContent());});
 function renderLists(){rl.replaceChildren(el('strong',(model.riddles||[]).length+' enigmas'));for(const q of model.riddles||[]){const item=el('article',null,'cafe-admin-item');item.append(el('span',q.title+(q.published?' · publicado':'')),button(q.published?'Copiar':'Editar',()=>{fillRiddle(q,q.published);rt.scrollIntoView({block:'center'});rt.focus();}));rl.append(item);}cl.replaceChildren(el('strong',(model.content||[]).length+' textos'));for(const c of model.content||[]){const item=el('article',null,'cafe-admin-item');item.append(el('span',c.title+' · '+(c.kind==='jornal'?'Jornal':'Leitura')+(c.active?'':' · oculto')),button('Editar',()=>{fillContent(c);ct.scrollIntoView({block:'center'});ct.focus();}));cl.append(item);}}
 async function load(){const n=++seq;status('Carregando banco do café…');try{const r=await api('admin_list',{});if(n!==seq)return;model=r;renderProducts();renderLists();status('Cardápio, enigmas e textos carregados.');}catch(e){if(n===seq)status(e.message||'Não foi possível carregar.');}}
 adminState.set(root,{load});load();
}
window.pvCafeV21=Object.freeze({prepareFullscreen,mount,mountAdmin,initialDraughts,draughtMoves});
})();
