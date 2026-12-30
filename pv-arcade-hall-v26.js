/* PV Game V26 — salão do fliperama. Reutiliza a câmera e a movimentação dos interiores. A economia continua no controlador original. */
(() => {
'use strict';
const W=640,H=432,RENDER_SCALE=2.4;
const stations=[
 {id:'snake',name:'Cobrinha',icon:'🐍',x:108,y:230,labelX:108,labelY:208},
 {id:'chicken',name:'Galinha na Rua',icon:'🐔',x:193,y:230,labelX:193,labelY:208},
 {id:'race',name:'Corrida Retrô',icon:'🏎️',x:278,y:230,labelX:278,labelY:208},
 {id:'tennis',name:'Tênis',icon:'🎾',x:364,y:230,labelX:364,labelY:208},
 {id:'penalty',name:'Pênaltis',icon:'⚽',x:449,y:230,labelX:449,labelY:208},
 {id:'volley',name:'Vôlei de Praia',icon:'🏐',x:534,y:230,labelX:534,labelY:208},
 {id:'tickets',name:'Balcão de fichas',icon:'🎟️',x:105,y:399,labelX:105,labelY:380}
];
// Six cabinet footprints, ticket counter and sofa. Coordinates calibrated to the art.
const solid=[[67,57,512,119],[38,290,130,90],[495,321,103,64],[19,112,36,52],[584,112,37,52],[19,267,25,39],[595,267,26,39]];
const clear=(x,y)=>x>=18&&x<=622&&y>=50&&y<=411&&!solid.some(([a,b,w,h])=>x>a-5&&x<a+w+5&&y>b-4&&y<b+h+5);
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
// Visitors circulate between the exhibits without crossing their footprints.
const patrols=[
 {key:'boy',skin:'clara',hair:'loiro',texture:'liso',outfit:'laranja',points:[[238,257],[350,257],[440,291],[360,358],[238,358]],speed:28},
 {key:'girl',skin:'media',hair:'castanho',texture:'liso',outfit:'azul',points:[[415,229],[519,253],[437,301],[306,289]],speed:30}
];
const fixed=[
 {key:'boy',skin:'escura',hair:'preto',texture:'crespo',outfit:'verde',x:108,y:201,dir:'up'},
 {key:'girl',skin:'clara',hair:'castanho',texture:'liso',outfit:'roxo',x:278,y:201,dir:'up'},
 {key:'boy',skin:'media',hair:'preto',texture:'liso',outfit:'azul',x:449,y:201,dir:'up'},
 {key:'girl',skin:'media',hair:'castanho',texture:'crespo',outfit:'verde',x:108,y:322,dir:'down',staff:true}
];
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
 r(0,0,W,H,'#1a1933');r(12,12,616,45,'#30244c');r(12,58,616,4,'#dc5bb5');
 for(let y=62;y<420;y+=24)for(let x=14;x<626;x+=24)r(x,y,23,23,((x-14)/24+(y-62)/24)%2?'#302d4b':'#38324e');
 for(let i=0;i<6;i++){const x=stations[i].x-31,y=65;const neon=['#5bdca5','#e4b658','#68c6e9','#cc83eb','#ed6fa8','#f7ca68'][i];r(x+3,y+3,65,100,'#151527');r(x,y,60,100,'#49355a');r(x+4,y+4,52,12,neon);r(x+7,y+20,46,44,'#101b2c');r(x+12,y+26,36,31,neon);r(x+4,y+67,52,17,'#342c45');r(x+16,y+72,5,5,'#efdeaf');r(x+37,y+72,5,5,'#da6c8a');}
 r(35,267,119,59,'#382644');r(40,270,109,51,'#75506e');r(54,278,21,16,'#c8b5d4');r(96,281,25,8,'#f1d69c');
 r(485,330,120,54,'#251f3e');r(489,334,112,46,'#66528e');r(280,388,80,24,'#955b8a');
 return c;
}
function npc(g,x,y,shirt,skin,hair,phase=0){
 const r=(a,b,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x+a),Math.round(y+b),w,h);};
 r(-8,-3,17,4,'#46382d88');r(-6,-11,5,10,'#34433b');r(1,-11,5,10,'#34433b');r(-8,-2,6,3,'#2f2927');r(2,-2,6,3,'#2f2927');
 r(-9,-22,18,12,shirt);r(-10,-20,3,10,skin);r(7,-20,3,10,skin);r(-5,-32,11,10,skin);r(-7,-33,15,5,hair);r(-7,-29,3,7,hair);r(5,-29,3,4,hair);r(-3,-26,2,2,'#372a23');r(3,-26,2,2,'#372a23');r(-1,-23,3,1,'#7e413e');r(-4,-21,8,2,'#e4d4ac');
}
function mount(o){
 const {root,modal,paintAvatar,paintNpc,closeButton,controls:sharedControls,fullscreenSession}=o;
 root.replaceChildren();modal.classList.add('cafe-expanded','arcade-hall-expanded');
 let active=true,frame=0,last=0,walkingTime=0,dir='down',pose='',x=clear(o.position?.x,o.position?.y)?o.position.x:320,y=clear(o.position?.x,o.position?.y)?o.position.y:376,joy={pointerId:null,x:0,y:0,speed:0},joyId=null,busy=false,subview=null;
 let vx=0,vy=0,walkBlend=0,routeSpeed=0;
 let route=[],routeTarget=null,cameraFollow=true,zoom=0,overview=false;
 const abort=new AbortController(),keys=new Set(),events={signal:abort.signal};
 const base=o.roomArt?.background?null:sceneArt(),avatar=document.createElement('canvas');avatar.width=96;avatar.height=120;
 let background=o.roomArt?.background||null;

 const records=Object.fromEntries(stations.filter(s=>s.id!=='tickets').map(s=>[s.id,o.record?.(s.id)??0]));
 const residents=[...patrols.map(makePatrol),...fixed.map(spec=>({spec,x:spec.x,y:spec.y,dir:spec.dir,pose:"",walking:0,blend:0,moving:false,fixed:true}))];
 for(const r of residents){r.sprite=document.createElement('canvas');r.sprite.width=96;r.sprite.height=120;}

 const shell=el('section',null,'cafe-shell'),stage=el('div',null,'cafe-stage'),canvas=el('canvas',null,'cafe-map');canvas.width=W;canvas.height=H;canvas.setAttribute('aria-label','Salão do Fliperama Mérit. Use o controle, setas ou botões de destino.');canvas.setAttribute('role','img');
 const controls=el('div',null,'cafe-controls'),joystick=el('div',null,'joystick cafe-joystick');joystick.setAttribute('role','group');joystick.setAttribute('aria-label','Controle de movimento do fliperama');
 const knob=el('span',null,'joystick-knob cafe-knob');joystick.append(knob);
 const nearText=el('strong','Explore o fliperama','cafe-near'),interaction=button('Aproxime-se de um local',()=>{const n=nearest();if(n)openPanel(n.id);},'cafe-main');interaction.disabled=true;
 const controlsRight=el('div',null,'cafe-action-area');controlsRight.append(nearText,interaction);
 controls.append(joystick,controlsRight);
 const destinations=el('nav',null,'cafe-destinations');destinations.setAttribute('aria-label','Máquinas e balcão do fliperama');destinations.hidden=true;
 const destinationToggle=button('☰ Destinos',()=>{destinations.hidden=!destinations.hidden;destinationToggle.setAttribute('aria-expanded',String(!destinations.hidden));},'cafe-dest-toggle');destinationToggle.setAttribute('aria-expanded','false');
 for(const s of stations)destinations.append(button(s.icon+' '+s.name,()=>{if(busy)return;stop();destinations.hidden=true;destinationToggle.setAttribute('aria-expanded','false');walkRouteTo(s.x,s.y);}));
 const tools=el('div',null,'cafe-camera-tools');
 const ticketHud=el('div','','arcade-hall-tickets');ticketHud.setAttribute('role','status');
 const zoomOut=button('−',()=>changeZoom(zoom/1.2));zoomOut.setAttribute('aria-label','Diminuir zoom');
 const zoomIn=button('+',()=>changeZoom(zoom*1.2));zoomIn.setAttribute('aria-label','Aumentar zoom');
 const follow=button('Seguir',()=>{cameraFollow=true;overview=false;zoom=playZoom();resize();});
 const overviewButton=button('Mapa',()=>{cameraFollow=false;overview=true;zoom=fitZoom();resize();camera.x=(W-camera.w)/2;camera.y=(H-camera.h)/2;});
 tools.append(zoomOut,zoomIn,follow,overviewButton);
 const shortcuts=el('div',null,'cafe-shortcuts');shortcuts.append(destinationToggle,destinations);
 const panel=el('section',null,'cafe-panel');panel.hidden=true;
 stage.append(canvas,controls,tools,shortcuts,ticketHud);shell.append(stage,panel);root.append(shell);
 const ctx=canvas.getContext('2d');let camera={x:0,y:0,w:W,h:H};
 const pointers=new Map();let pinchStart=null,dragged=false;
 const on=(node,event,fn,opt={})=>node.addEventListener(event,fn,{...opt,signal:abort.signal});
 const alive=()=>active&&root.contains(shell)&&modal.open;
 
 function stop(){vx=vy=routeSpeed=walkBlend=0;keys.clear();route=[];routeTarget=null;pointers.clear();pinchStart=null;dragged=false;if(sharedControls?.reset)sharedControls.reset(joystick,joy);else {Object.assign(joy,{pointerId:null,x:0,y:0,speed:0});knob.style.transform='translate(0,0)';}joyId=null;}
 function centerCamera(dt=null){const tx=camera.w>=W?(W-camera.w)/2:Math.max(0,Math.min(W-camera.w,x-camera.w/2)),ty=camera.h>=H?(H-camera.h)/2:Math.max(0,Math.min(H-camera.h,y-camera.h/2));const f=dt===null?1:1-Math.exp(-dt*16);camera.x+=(tx-camera.x)*f;camera.y+=(ty-camera.y)*f;if(Math.abs(tx-camera.x)<.02)camera.x=tx;if(Math.abs(ty-camera.y)<.02)camera.y=ty;}
 function boundCamera(){camera.x=camera.w>=W?(W-camera.w)/2:Math.max(0,Math.min(W-camera.w,camera.x));camera.y=camera.h>=H?(H-camera.h)/2:Math.max(0,Math.min(H-camera.h,camera.y));}
 function dimensions(){return [Math.max(1,stage.clientWidth||640),Math.max(1,stage.clientHeight||432)];}
 function fitZoom(){const [w,h]=dimensions();return Math.min(w/W,h/H);}
 function coverZoom(){const [w,h]=dimensions();return Math.max(w/W,h/H);}
 function maxZoom(){return Math.max(coverZoom()*2.4,1.7);}
 function playZoom(){return Math.min(maxZoom(),Math.max(coverZoom(),fitZoom()*1.28));}
 function changeZoom(next,screenX=null,screenY=null){const [w,h]=dimensions(),sx=screenX??w/2,sy=screenY??h/2;const worldX=camera.x+sx/w*camera.w,worldY=camera.y+sy/h*camera.h;overview=false;cameraFollow=false;zoom=Math.max(coverZoom(),Math.min(maxZoom(),next));resize();camera.x=worldX-sx/w*camera.w;camera.y=worldY-sy/h*camera.h;boundCamera();}

 function stationDistance(s){return Math.hypot(s.x-x,s.y-y);}
 function nearest(){const n=stations.map(s=>[s,stationDistance(s)]).sort((a,b)=>a[1]-b[1])[0];return n&&n[1]<=43?n[0]:null;}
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
   for(const r of residents){if(!r.fixed)updatePatrol(r,dt);r.blend+=((r.moving?1:0)-r.blend)*(1-Math.exp(-dt*15));}
   // Staff stay behind the corresponding desk, facing the visitor.
   // Visitors are still controlled by the existing patrol/interaction system.
   ctx.imageSmoothingEnabled=false;ctx.fillStyle='#221b39';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.save();ctx.scale(canvas.width/camera.w,canvas.height/camera.h);ctx.translate(-camera.x,-camera.y);ctx.drawImage(background||base,0,0,W,H);

   for(const s of stations){
    if(s.id!=='tickets'){ctx.fillStyle=['#ffc975','#80d8da','#f287c3'][Math.floor(t/420+s.x/70)%3];ctx.fillRect(s.labelX-3,s.labelY-8,6,3);}
    const close=stationDistance(s)<=43;
    ctx.fillStyle=close?'#f7d36d':'#f4e1af';ctx.fillRect(s.x-4,s.y-4,8,8);ctx.fillStyle='#386447';ctx.fillRect(s.x-1,s.y-1,3,3);
   }
   if(routeTarget){ctx.strokeStyle='#f9db8b';ctx.lineWidth=2;ctx.strokeRect(routeTarget[0]-5,routeTarget[1]-5,10,10);}

   // The source art is kept pixel-sharp. Subpixel positions and continuous
   // bobbing replace the old rounded motion and abrupt up/down bounce.
   const horizontal=d=>d==='left'||d==='right';
   pose=paintAvatar(avatar,dir,walkingTime,moving&&horizontal(dir),pose);
   const actors=residents.map(r=>({r,px:r.x,py:r.y}));actors.push({r:null,px:x,py:y});actors.sort((a,b)=>a.py-b.py);
   for(const {r,px,py} of actors){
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

   for(const s of stations){
    ctx.font='bold 8px monospace';ctx.textAlign='center';const w=s.name.length*4.82+8;const close=stationDistance(s)<=43;
    ctx.fillStyle='#28203de8';ctx.fillRect(s.labelX-w/2,s.labelY,w,14);ctx.fillStyle=close?'#ffdd87':'#f4defe';ctx.fillText(s.name,s.labelX,s.labelY+10);
   }
   ctx.restore();
   const n=nearest();const name=n?(n.id==='tickets'?n.name:n.name+' · Recorde: '+records[n.id]):'Explore o fliperama';if(nearText.textContent!==name)nearText.textContent=name;interaction.disabled=!n||busy;interaction.textContent=n?(n.id==='tickets'?'Consultar fichas':'Jogar · '+n.name):'Aproxime-se de uma máquina';
  }
  frame=requestAnimationFrame(paint);
 }
 function joystickMove(e){if(sharedControls?.read){sharedControls.read(joystick,joy,e);return;}const b=joystick.getBoundingClientRect(),cx=b.left+b.width/2,cy=b.top+b.height/2;let a=e.clientX-cx,c=e.clientY-cy;const m=b.width*.28,n=Math.hypot(a,c),dead=m*.18;joy.x=a;joy.y=c;joy.speed=Math.max(0,(Math.min(n,m)-dead)/(m-dead));if(n>m){a*=m/n;c*=m/n;}knob.style.transform='translate('+a+'px,'+c+'px)';}
 if(sharedControls?.install)sharedControls.install(joystick,stage,'arcade-hall',()=>alive()&&!subview&&joyId===null&&!pointers.size,events);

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
 function showScene(){if(busy)return;notice="";subview=null;panel.hidden=true;panel.replaceChildren();stage.hidden=controls.hidden=false;destinations.hidden=true;destinationToggle.setAttribute('aria-expanded','false');resize();stop();}
 let access=o.access;
 function setAccess(next){
  access=next;
  ticketHud.textContent='🎟 '+next.tokens+'/4 fichas';
  if(subview==='tickets'&&!busy)renderCounter();
 }
 let notice='';
 function renderCounter(){
  if(!alive()||subview!=='tickets')return;
  panel.replaceChildren();
  const head=el('div',null,'cafe-panel-head');head.append(el('h2','🎟️ Balcão de fichas'),button('← Voltar ao salão',showScene));panel.append(head);
  panel.append(el('p','Olá! Cada partida custa uma ficha. Você recebe 4 fichas por 1 Merit Coin.'),el('p','Saldo: '+access.coins+' MC · Fichas: '+access.tokens+'/4','arcade-counter-balance'));
  if(access.locked)panel.append(el('p','O acesso está bloqueado. Consulte as contas no Banco.'));
  else if(access.tokens>0)panel.append(el('p','Você já tem fichas. Divirta-se nas máquinas! Quando a última terminar, o fliperama fechará.'));
  else if(access.coins<1)panel.append(el('p','Você precisa de 1 Merit Coin para comprar as fichas.'));
  else{
   const buy=button('Comprar 4 fichas · 1 MC',async()=>{
    if(busy||!alive())return;
    busy=true;buy.disabled=true;msg.textContent='Confirmando compra no Banco…';
    try{const result=await o.buy();if(!alive())return;notice='Compra confirmada!';setAccess(result);}
    catch(error){if(alive())notice=error.message||'Não foi possível confirmar. Tente novamente.';}
    finally{busy=false;if(alive()&&subview==='tickets')renderCounter();}
   },'primary');panel.append(buy);
  }
  const msg=el('p',notice,'notice');msg.setAttribute('role','status');panel.append(msg);
  if(busy)for(const b of panel.querySelectorAll('button'))b.disabled=true;
 }
 function openPanel(id){
  if(!alive()||busy||access.locked)return;
  if(id!=='tickets'){
   if(access.tokens<1){notice='Você precisa comprar fichas antes de jogar.';openPanel('tickets');return;}
   o.play(id,{x,y});return;
  }
  stop();subview=id;stage.hidden=controls.hidden=destinations.hidden=true;destinationToggle.setAttribute('aria-expanded','false');panel.hidden=false;renderCounter();
 }
 setAccess(access);
 frame=requestAnimationFrame(paint);
 return {dispose(){if(!active)return;active=false;cancelAnimationFrame(frame);abort.abort();ro.disconnect();stop();if(closeButton)closeButton.disabled=false;modal.classList.remove('cafe-expanded','arcade-hall-expanded');fullscreenSession?.release();},setAccess,get busy(){return busy;},get position(){return {x,y};},get npcPositions(){return residents.map(r=>({x:r.x,y:r.y}));}};
}
window.pvArcadeHallV26=Object.freeze({mount,stations,clear,pathBetween});
})();
