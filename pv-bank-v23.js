/* PV Game V23.1. Banco da Vila: interface isolada; operações financeiras delegadas ao jogo. */
(() => {
'use strict';
const W=640,H=432,RENDER_SCALE=2.4;
const stations=[
 {id:'ledger',name:'Extrato',icon:'📄',x:126,y:183},
 {id:'manager',name:'Gerente',icon:'💬',x:320,y:183},
 {id:'bills',name:'Pagar contas',icon:'🪙',x:515,y:183}
];
// Footprints aligned to the original 640×432 bank scene.
const solid=[[41,89,170,62],[254,89,132,62],[431,89,169,62],
 [23,252,112,51],[505,252,112,51],[18,365,40,48],[581,365,40,48]];
const clear=(x,y)=>x>=18&&x<=622&&y>=151&&y<=411&&!solid.some(([a,b,w,h])=>x>a-5&&x<a+w+5&&y>b-4&&y<b+h+5);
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
 {key:'boy',skin:'clara',hair:'loiro',texture:'liso',outfit:'laranja',points:[[171,214],[241,220],[267,302],[160,342],[155,256]],speed:33},
 {key:'girl',skin:'media',hair:'castanho',texture:'liso',outfit:'azul',points:[[466,218],[486,337],[400,365],[381,285],[422,235]],speed:35}
];
const seatedSpecs=[
 {key:'girl',skin:'morena',hair:'preto',texture:'crespo',outfit:'roxo',x:61,y:288,dir:'down',table:0,side:0},
 {key:'boy',skin:'escura',hair:'preto',texture:'crespo',outfit:'azul',x:96,y:288,dir:'down',table:0,side:1},
 {key:'girl',skin:'media',hair:'castanho',texture:'liso',outfit:'verde',x:542,y:288,dir:'down',table:1,side:0},
 {key:'boy',skin:'clara',hair:'castanho',texture:'liso',outfit:'laranja',x:577,y:288,dir:'down',table:1,side:1}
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
function sceneArt(){
 const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
 const r=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h);};
 r(0,0,W,H,'#473021');r(14,14,612,77,'#a47c4c');
 for(let y=91;y<420;y+=23)for(let x=14;x<626;x+=23)r(x,y,22,22,((x-14)/23+(y-91)/23)%2?'#a2a87b':'#e4cc9f');
 for(const [x,y,w,h] of solid){r(x+3,y+4,w,h,'#6b5235');r(x,y,w,h,'#4a3526');r(x+3,y+3,w-6,h-6,y<151?'#ac7743':'#46634c');r(x+4,y+4,w-8,3,'#e8b972');}
 r(271,386,98,26,'#473021');r(275,390,90,18,'#345c43');
 g.fillStyle='#f9e5ae';g.font='bold 13px monospace';g.fillText('BANCO DA VILA',267,47);
 return c;
}
// Staff use exactly the same source sprite and proportions as the village NPCs.
const staffSpecs=[
 {x:128,y:91,key:'girl',skin:'morena',hair:'castanho',texture:'liso',outfit:'original',manager:false},
 {x:320,y:91,key:'boy',skin:'media',hair:'castanho',texture:'liso',outfit:'original',manager:true},
 {x:510,y:91,key:'boy',skin:'escura',hair:'preto',texture:'crespo',outfit:'original',manager:false}
];
// Recolour the existing sprite's fabric, keeping its original outlines,
// texture, lighting and facial features. Only the bank staff are affected.
function dressStaff(sprite,manager){
 const g=sprite.getContext('2d'),im=g.getImageData(0,0,96,120),d=im.data;
 for(let i=0;i<d.length;i+=4){
  if(d[i+3]<10)continue;
  const x=(i/4)%96,y=Math.floor(i/4/96),r=d[i],gr=d[i+1],b=d[i+2];
  const light=(r+gr+b)/3;
  // Light neutral fabric of the existing shirt (not the skin or outline).
  if(y>=57&&y<89&&r>83&&gr>83&&b>85&&Math.max(r,gr,b)-Math.min(r,gr,b)<66){
   const k=Math.max(.45,Math.min(1.15,light/171));
   const col=manager?[47,92,69]:[70,105,125];d[i]=col[0]*k;d[i+1]=col[1]*k;d[i+2]=col[2]*k;
  }
  // Replace the small school badge with the bank uniform fabric.
  if(manager&&x>=52&&x<=59&&y>=67&&y<=77&&((r>gr+22&&r>b+19)||(b>r+19&&b>gr+10))){
   const k=Math.max(.60,Math.min(1.10,light/145));d[i]=47*k;d[i+1]=92*k;d[i+2]=69*k;
  }
  // Grey hair for the manager, preserving the original locks and shading.
  if(manager&&(y<34||(y<41&&Math.abs(x-48)>17))&&r>gr*1.10&&gr>b*1.04&&r>30&&r<150){
   const k=Math.max(.35,Math.min(1.12,light/85));d[i]=126*k;d[i+1]=126*k;d[i+2]=117*k;
  }
 }
 g.putImageData(im,0,0);
 if(manager){
  // Small shirt collar and gold tie, placed within the existing torso.
  g.fillStyle='#e5dfc5';g.fillRect(41,62,14,5);g.fillRect(45,67,6,5);
  g.fillStyle='#ac7731';g.fillRect(46,66,4,3);g.fillRect(47,69,3,10);g.fillRect(46,77,5,3);
  g.fillStyle='#e9bd63';g.fillRect(47,69,2,8);
  // Fine, subdued glasses that frame the original eyes.
  g.strokeStyle='#4a3d32';g.lineWidth=1.5;g.strokeRect(33,37,12,12);g.strokeRect(51,37,12,12);
  g.fillStyle='#4a3d32';g.fillRect(45,41,6,2);
 }
}
function makeStaff(spec){const sprite=document.createElement('canvas');sprite.width=96;sprite.height=120;return {spec,x:spec.x,y:spec.y,employee:true,manager:spec.manager,sprite,pose:'',ready:false};}
function prepareStaff(r,paintNpc){
 if(r.ready||!paintNpc)return r.ready;
 const pose=paintNpc(r.sprite,'down',0,false,r.pose,r.spec);if(!pose)return false;
 r.pose=pose;dressStaff(r.sprite,r.manager);r.ready=true;return true;
}
// Fallback only if the shared sprite atlas has not loaded yet.
function drawEmployee(g,x,y,manager,t){
 const r=(a,b,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x+a),Math.round(y+b),w,h);};
 const skin=manager?'#d8a679':'#a77350',hair=manager?'#75695e':'#322b27',jacket=manager?'#234d3a':'#415365';
 r(-8,-3,16,4,'#2e251b66');r(-7,-12,6,10,'#26342d');r(1,-12,6,10,'#26342d');r(-8,-3,7,3,'#282521');r(1,-3,7,3,'#282521');
 r(-9,-24,18,13,jacket);r(-11,-22,3,10,jacket);r(8,-22,3,10,jacket);r(-3,-24,6,10,'#f1e2bd');r(-1,-23,2,7,'#e3ba5e');
 r(-6,-34,12,10,skin);r(-7,-36,14,6,hair);r(-7,-31,2,5,hair);r(5,-31,2,5,hair);r(-4,-30,3,2,'#403929');r(1,-30,3,2,'#403929');if(manager)r(-1,-30,2,1,'#403929');r(-2,-26,4,1,'#875b44');
 const lift=manager&&t%5000<650?3:0;r(-11,-12-lift,3,4,skin);r(8,-12,3,4,skin);
}
function npc(g,x,y,shirt,skin,hair,phase=0){
 const r=(a,b,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x+a),Math.round(y+b),w,h);};
 r(-8,-3,17,4,'#46382d88');r(-6,-11,5,10,'#34433b');r(1,-11,5,10,'#34433b');r(-8,-2,6,3,'#2f2927');r(2,-2,6,3,'#2f2927');
 r(-9,-22,18,12,shirt);r(-10,-20,3,10,skin);r(7,-20,3,10,skin);r(-5,-32,11,10,skin);r(-7,-33,15,5,hair);r(-7,-29,3,7,hair);r(5,-29,3,4,hair);r(-3,-26,2,2,'#372a23');r(3,-26,2,2,'#372a23');r(-1,-23,3,1,'#7e413e');r(-4,-21,8,2,'#e4d4ac');
}
function mount(o){
 const {root,modal,paintAvatar,paintNpc,closeButton,controls:sharedControls,fullscreenSession,renderAccount,initialStation}=o;
 root.replaceChildren();modal.classList.add('cafe-expanded','bank-expanded');
 let active=true,frame=0,last=0,walkingTime=0,dir='down',pose='',x=320,y=376,joy={pointerId:null,x:0,y:0,speed:0},joyId=null,busy=false,subview=null;
 let vx=0,vy=0,walkBlend=0,routeSpeed=0;
 let route=[],routeTarget=null,cameraFollow=true,zoom=0,overview=false;
 const abort=new AbortController(),keys=new Set(),events={signal:abort.signal};
 const base=sceneArt(),avatar=document.createElement('canvas');avatar.width=96;avatar.height=120;
 let background=null;
 if(typeof Image==='function'){const photo=new Image();photo.onload=()=>{if(active)background=photo;};photo.onerror=()=>{};photo.src='./images/pv-banco-v23.png';}
 const residents=[...seatedSpecs.map(makeSeated),...patrols.map(makePatrol)];
 const staff=staffSpecs.map(makeStaff),manager=staff.find(r=>r.manager);
 for(const r of residents){r.sprite=document.createElement('canvas');r.sprite.width=96;r.sprite.height=120;}

 const shell=el('section',null,'cafe-shell'),stage=el('div',null,'cafe-stage'),canvas=el('canvas',null,'cafe-map');canvas.width=W;canvas.height=H;canvas.setAttribute('aria-label','Interior do Banco da Vila. Use o controle, setas ou botões de destino.');canvas.setAttribute('role','img');
 const controls=el('div',null,'cafe-controls'),joystick=el('div',null,'joystick cafe-joystick');joystick.setAttribute('role','group');joystick.setAttribute('aria-label','Controle de movimento do banco');
 const knob=el('span',null,'joystick-knob cafe-knob');joystick.append(knob);
 const nearText=el('strong','Explore o banco','cafe-near'),interaction=button('Aproxime-se de um local',()=>{const n=nearest();if(n)openPanel(n.id);},'cafe-main');interaction.disabled=true;
 const controlsRight=el('div',null,'cafe-action-area');controlsRight.append(nearText,interaction);
 controls.append(joystick,controlsRight);
 const destinations=el('nav',null,'cafe-destinations');destinations.setAttribute('aria-label','Destinos do banco');destinations.hidden=true;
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
 let backButton=null,tipIndex=0;
 function setBusy(v){busy=!!v;if(closeButton)closeButton.disabled=busy;if(backButton)backButton.disabled=busy;}
 on(modal,'cancel',e=>{if(busy)e.preventDefault();});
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

   for(const s of stations){
    const close=Math.hypot(s.x-x,s.y-y)<=43;
    ctx.fillStyle=close?'#f7d36d':'#f4e1af';ctx.fillRect(s.x-4,s.y-4,8,8);ctx.fillStyle='#386447';ctx.fillRect(s.x-1,s.y-1,3,3);
   }
   if(routeTarget){ctx.strokeStyle='#f9db8b';ctx.lineWidth=2;ctx.strokeRect(routeTarget[0]-5,routeTarget[1]-5,10,10);}

   // The source art is kept pixel-sharp. Subpixel positions and continuous
   // bobbing replace the old rounded motion and abrupt up/down bounce.
   const horizontal=d=>d==='left'||d==='right';
   pose=paintAvatar(avatar,dir,walkingTime,moving&&horizontal(dir),pose);
   const actors=[...residents,...staff].map(r=>({r,px:r.x,py:r.y}));actors.push({r:null,px:x,py:y});actors.sort((a,b)=>a.py-b.py);
   const bubbles=[];
   const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
   for(const {r,px,py} of actors){
    if(r?.employee){
     const lift=reduced?0:(.5-.5*Math.cos(t/660))*.26;
     if(prepareStaff(r,paintNpc)){ctx.drawImage(r.sprite,px-13,py-32-lift,26,32);}
     else drawEmployee(ctx,px,py,r.manager,t);
     if(r.manager&&Math.hypot(x-320,y-183)<=43&&!reduced&&t%4600<1800)bubbles.push({x:px+11,y:py-34});
     continue;
    }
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
   for(const s of stations){
    ctx.font='bold 11px monospace';ctx.textAlign='center';const w=s.name.length*6.7+16;const close=Math.hypot(s.x-x,s.y-y)<=43;
    ctx.fillStyle='#26392d';ctx.fillRect(s.x-w/2,s.y+7,w,19);ctx.fillStyle=close?'#ffe18e':'#e8d8ab';ctx.fillText(s.name,s.x,s.y+20);
   }
   ctx.restore();
   const n=nearest();const name=n?n.name:'Explore o banco';if(nearText.textContent!==name)nearText.textContent=name;interaction.disabled=!n||busy;interaction.textContent=n?'Interagir · '+n.name:'Aproxime-se de um local';
  }
  frame=requestAnimationFrame(paint);
 }
 function joystickMove(e){if(sharedControls?.read){sharedControls.read(joystick,joy,e);return;}const b=joystick.getBoundingClientRect(),cx=b.left+b.width/2,cy=b.top+b.height/2;let a=e.clientX-cx,c=e.clientY-cy;const m=b.width*.28,n=Math.hypot(a,c),dead=m*.18;joy.x=a;joy.y=c;joy.speed=Math.max(0,(Math.min(n,m)-dead)/(m-dead));if(n>m){a*=m/n;c*=m/n;}knob.style.transform='translate('+a+'px,'+c+'px)';}
 if(sharedControls?.install)sharedControls.install(joystick,stage,'bank',()=>alive()&&!subview&&joyId===null&&!pointers.size,events);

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
 function showScene(){if(busy)return;subview=null;panel.hidden=true;panel.replaceChildren();backButton=null;stage.hidden=controls.hidden=false;destinations.hidden=true;destinationToggle.setAttribute('aria-expanded','false');resize();stop();}
 const tips=[
 ['Planeje sua semana','Olá! Antes de gastar suas Merit Coins, reserve o necessário para as contas da casa. Depois, decida o que fazer com o restante.'],
 ['Necessidade ou desejo?','Água, energia e alimentação são necessidades; um novo item de decoração é um desejo. Priorize as necessidades antes de realizar compras.'],
 ['Confira seu extrato','Observe o que entrou e saiu do seu saldo. Assim você entende para onde foram suas moedas e evita gastar mais do que tem.'],
 ['Respeite os vencimentos','As despesas da casa são semanais. Consulte o caixa de pagamento regularmente e organize suas moedas antes da data de vencimento.'],
 ['Faça uma reserva','Guardar algumas moedas para quando surgir um imprevisto é uma boa forma de cuidar do seu orçamento.'],
 ['Estabeleça uma meta','Escolha um item que deseja comprar. Pesquise seu preço, acompanhe seu saldo e junte moedas aos poucos.'],
 ['Evite compras por impulso','Antes de comprar, pergunte a si mesmo: preciso disso agora? Tenho moedas suficientes para pagar minhas contas depois?'],
 ['Aprenda com suas escolhas','Se o orçamento apertar, reveja suas prioridades. Estude na Escola, acompanhe seu extrato e planeje os próximos gastos.']
 ];
 function renderTips(target){
  target.replaceChildren();
  const card=el('article',null,'bank-manager-card'),intro=el('div',null,'bank-manager-intro');
  const portrait=el('canvas',null,'bank-manager-portrait');portrait.width=96;portrait.height=120;portrait.setAttribute('aria-label','Gerente do Banco');const g=portrait.getContext('2d');if(prepareStaff(manager,paintNpc))g.drawImage(manager.sprite,0,0);else{g.scale(2.4,2.4);drawEmployee(g,20,43,true,1000);}
  const desc=el('div');desc.append(el('h3','Gerente do Banco'),el('p','Vamos aprender a cuidar das Merit Coins?'));intro.append(portrait,desc);
  const tip=el('div',null,'bank-tip'),count=el('small','Dica '+(tipIndex+1)+' de '+tips.length);tip.append(count,el('h3',tips[tipIndex][0]),el('p',tips[tipIndex][1]));
  const nav=el('div',null,'bank-tip-nav');const prev=button('← Anterior',()=>{tipIndex--;renderTips(target);});prev.disabled=tipIndex===0;const next=button(tipIndex===tips.length-1?'Rever dicas':'Próxima dica →',()=>{tipIndex=(tipIndex+1)%tips.length;renderTips(target);},'cafe-main');nav.append(prev,next);
  card.append(intro,tip,nav);target.append(card);
 }
 function openPanel(id){
  if(!alive()||busy)return;stop();subview=id;stage.hidden=controls.hidden=destinations.hidden=true;destinationToggle.setAttribute('aria-expanded','false');panel.hidden=false;panel.replaceChildren();
  const h=el('div',null,'cafe-panel-head');backButton=button('← Voltar ao banco',showScene);h.append(el('h2',stations.find(s=>s.id===id)?.name||'Banco da Vila'),backButton);const target=el('div',null,'bank-account');panel.append(h,target);
  if(id==='manager'){renderTips(target);return;}
  const failed=()=>{if(alive()&&panel.contains(target)){target.replaceChildren(el('p','Não foi possível carregar.','cafe-notice'),button('Tentar novamente',()=>openPanel(id),'cafe-main'));}};
  try{Promise.resolve(renderAccount(target,id,v=>{if(alive()&&panel.contains(target))setBusy(v);})).catch(failed);}catch{failed();}
 }
 frame=requestAnimationFrame(paint);
 if(initialStation==='bills'){x=515;y=183;openPanel('bills');}
 return {dispose(){if(!active)return;active=false;cancelAnimationFrame(frame);abort.abort();ro.disconnect();stop();if(closeButton)closeButton.disabled=false;modal.classList.remove('cafe-expanded','bank-expanded');fullscreenSession?.release();},get busy(){return busy;},get position(){return {x,y};},get npcPositions(){return residents.map(r=>({x:r.x,y:r.y,seated:r.seated===true}));}};
}
window.pvBankV23=Object.freeze({mount});
})();
