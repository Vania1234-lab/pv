/* PV Game V25.1 — full-quality room art, prepared once per visit/session. */
(() => {
'use strict';
const sources=Object.freeze({
 school:{background:'./images/v25/pv-escola-a17496dba4df.webp'},
 cafe:{background:'./images/v24/pv-cafe-v22-5c4881d92109.webp'},
 bank:{background:'./images/v24/pv-banco-v23-bc48f0f5b881.webp',staff:'./images/v24/pv-banco-funcionarios-v23-0b288069809e.webp'},
 museum:{background:'./images/v24/pv-museu-v23-a96621d2a5a5.webp'},
 arcade:{background:'./images/v26/pv-fliperama-3a13b2d6efbe.webp'}
});
const ready=new Map(),inflight=new Map(),warmed=new Set(),failedWarm=new Set();
const nav=()=>window.navigator||{};
const maxReady=()=>Number(nav().deviceMemory)>0&&Number(nav().deviceMemory)<=2?1:2;
function canSpeculate(){
 const link=nav().connection||nav().mozConnection||nav().webkitConnection;
 return nav().onLine!==false&&!link?.saveData&&!/^(slow-2g|2g|3g)$/.test(link?.effectiveType||'')&&!(Number(nav().deviceMemory)>0&&Number(nav().deviceMemory)<=2)&&!document.hidden;
}
function touch(key,result){
 ready.delete(key);ready.set(key,result);
 while(ready.size>maxReady())ready.delete(ready.keys().next().value);
}
function imageTask(url,priority){
 const image=new Image();
 image.decoding='async';image.fetchPriority=priority;
 let done=false,timer=null;
 const promise=new Promise((resolve,reject)=>{
  function settle(error){
   if(done)return;done=true;clearTimeout(timer);image.onload=image.onerror=null;
   if(error){try{image.removeAttribute('src');}catch{}reject(error);}else resolve(image);
  }
  image.onerror=()=>settle(new Error('Não foi possível carregar a imagem.'));
  image.onload=async()=>{
   // The load event alone can precede raster decoding; wait for decode when supported.
   try{if(typeof image.decode==='function')await image.decode();}
   catch{if(!image.naturalWidth){settle(new Error('Não foi possível preparar a imagem.'));return;}}
   if(image.naturalWidth>0)settle();else settle(new Error('Imagem indisponível.'));
  };
  timer=setTimeout(()=>settle(new Error('A conexão demorou para carregar a imagem.')),20000);
  image.src=url;
 });
 return {image,promise};
}
function peek(key){const hit=ready.get(key);if(hit)touch(key,hit);return hit||null;}
function load(key,priority='high'){
 if(!Object.hasOwn(sources,key))return Promise.reject(new Error('Ambiente indisponível.'));
 const cached=peek(key);if(cached)return Promise.resolve(cached);
 if(inflight.has(key)){
  const task=inflight.get(key);
  if(priority==='high')for(const item of task.images)item.image.fetchPriority='high';
  return task.promise;
 }
 const names=Object.keys(sources[key]),images=names.map(name=>imageTask(sources[key][name],priority));
 const task={images,promise:null};
 task.promise=Promise.all(images.map(i=>i.promise)).then(values=>{
  const result=Object.freeze(Object.fromEntries(names.map((name,i)=>[name,values[i]])));
  warmed.add(key);failedWarm.delete(key);touch(key,result);return result;
 }).finally(()=>{if(inflight.get(key)===task)inflight.delete(key);});
 inflight.set(key,task);return task.promise;
}
// V29: no automatic tour through all five rooms. Prepare only the room
// the player indicates, after a short dwell, and only on a suitable device.
let timer=null,warming=false,hintKey=null,gate=()=>false,active=false;
function clearHint(){if(timer!==null){clearTimeout(timer);timer=null;}hintKey=null;}
function schedule(){
 if(timer!==null||warming||!active||!hintKey)return;
 timer=setTimeout(()=>{timer=null;run();},450);
}
function run(){
 if(!active||!canSpeculate()||!gate()){clearHint();return;}
 const key=hintKey;hintKey=null;
 if(!key||warmed.has(key)||failedWarm.has(key)||inflight.has(key))return;
 warming=true;
 load(key,'low').catch(()=>failedWarm.add(key)).finally(()=>{warming=false;schedule();});
}
function prime(canRun){gate=canRun;active=true;}
function hint(key){
 if(!active||!Object.hasOwn(sources,key)||!canSpeculate()||ready.has(key)||warmed.has(key)||inflight.has(key)||failedWarm.has(key))return;
 if(hintKey!==key){clearHint();hintKey=key;}
 schedule();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearHint();});
window.pvRoomArtV251=Object.freeze({load,peek,prime,hint,canSpeculate});
})();
