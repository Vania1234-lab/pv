'use strict';
// V29 — public assets only. No account, HTML navigation or API payloads are stored.
const SCOPE = new URL(self.registration.scope);
const PREFIX = 'pv-game-pwa:' + SCOPE.pathname + ':';
const CACHE = PREFIX + 'v25-escola-viva-v29-performance-20261230';
const ART_CACHE=PREFIX+'immutable-art-v1';
const at = path => new URL(path,SCOPE).href;
const STATIC = [
  'pv-audio.js?v=25.4',
  'pv-arcade-hall-v26.js?v=26','pv-arcade-hall-v26.css?v=26','pv-room-art-v25-1.js?v=26',
  'pv-audio.js?v=25.3','pv-audio.css?v=25.3',
  'pv-room-art-v25-1.js?v=25.1','pv-room-art-v25-1.css?v=25.1',
  'pv-cafe-v21.js?v=25.1','pv-bank-v23.js?v=25.1','pv-museum-v23.js?v=25.1','pv-school-v25.js?v=25.1',
  'pv-school-v25.js?v=25','pv-school-v25.css?v=25',
  'pv-cafe-v21.js?v=24','pv-bank-v23.js?v=24','pv-museum-v23.js?v=24','pv-commercial.js?v=24',
  'pv-museum-v23.js', 'pv-museum-v23.css', 'images/pv-museu-v23.png',
  'pv-bank-v23.js', 'pv-bank-v23.css', 'images/pv-banco-v23.png', 'images/pv-banco-funcionarios-v23.png',
  'pv-cafe-v21.js', 'pv-cafe-v21.css', 'images/pv-cafe-v22.png', 'offline.html', 'termos.html', 'manifest.webmanifest', 'pv-install.js', 'pv-audio.js', 'pv-audio.css', 'pv-school-v11.js', 'pv-school-v11.css', 'pv-commercial.css', 'pv-commercial.js', 'pv-pix-real.js', 'pv-commercial.css?v=14.3', 'pv-commercial.js?v=14.3', 'pv-pix-real.js?v=14.3', 'images/pv-comercial.png',
  'icons/pv-192.png', 'icons/pv-512.png',
  'icons/pv-maskable-512.png', 'icons/apple-touch-icon.png'
].map(at);
const STATIC_SET=new Set(STATIC);
// Immutable resources have hashes built from their actual file bytes.
const IMMUTABLE_SET=new Set([
  // V29 — fingerprints of actual bytes; cache first on later visits.
  "performance/c38b27517093/pv-arcade-hall-v26.css",
  "performance/2dda6c344a7d/pv-arcade-hall-v26.js",
  "performance/11cbedbd2512/pv-audio.css",
  "performance/70ad73c89e51/pv-audio.js",
  "performance/7e1c0352373c/pv-bank-v23.css",
  "performance/aada06aaa3bc/pv-bank-v23.js",
  "performance/6bdd9a21c8a4/pv-cafe-v21.css",
  "performance/f099d34ffecd/pv-cafe-v21.js",
  "performance/455171009031/pv-commercial.css",
  "performance/c6e5e5bffb74/pv-commercial.js",
  "performance/b76f0f5d90d8/pv-install.js",
  "performance/13966e71dcb3/pv-museum-v23.css",
  "performance/fd7604e5ce43/pv-museum-v23.js",
  "performance/f96747b556a6/pv-pix-real.js",
  "performance/f1c0abf982a3/pv-room-art-v25-1.css",
  "performance/1771f8f60fd9/pv-room-art-v25-1.js",
  "performance/fdf87e1d8583/pv-school-v11.css",
  "performance/6c2dd7611a7d/pv-school-v11.js",
  "performance/041e22fd9338/pv-school-v25.css",
  "performance/490f08405042/pv-school-v25.js",
  "images/v28/casa-vazia-720d4a6ccbff.webp",
  "images/v28/item-pool-cb19d955aaa1.webp",
  "images/v28/item-loungers-7937ed9040c0.webp",
  "images/v28/item-garden-front-4de5c8f59898.webp",
  "images/v28/item-garden-entry-326a2dde5e9d.webp",
  "images/v28/item-lamp-5bf50e22e9a7.webp",
  "images/v28/item-toolbox-bf4096311d5c.webp",
  "images/v28/item-gamer-rug-65126511792a.webp",
  "images/v28/item-rug-6904dc0d5aff.webp",
  "images/v28/casa-completa-a7fe6e15f3ec.webp",
  "images/v27/item-air-gamer-7faadf457fa1.webp",
  "images/v27/item-air-living-06626c0d018d.webp",
  "images/v27/item-armchair-021028cac7cc.webp",
  "images/v27/banheiro-cd6a747089fd.webp",
  "images/v27/item-barbecue-796cde6e6243.webp",
  "images/v27/item-barrel-a1329f0d95e2.webp",
  "images/v27/item-bed-eb14997a16eb.webp",
  "images/v27/item-bike-57786f4a112f.webp",
  "images/v27/item-car-d9bb648ef969.webp",
  "images/v27/casa-completa-c663e1838e88.webp",
  "images/v27/casa-vazia-76666c6e212b.webp",
  "images/v27/item-cooler-d1ffe3cf571e.webp",
  "images/v27/item-curtain-1cd33f0ce08e.webp",
  "images/v27/item-dining-0c9d8285ccbe.webp",
  "images/v27/item-fan-4bc9d2938bb3.webp",
  "images/v27/item-float-18fb955b6528.webp",
  "images/v27/item-gamer-bed-4d789e9bed3a.webp",
  "images/v27/item-gamer-chair-23cd7cc40a3c.webp",
  "images/v27/item-gamer-desk-337f0ee3a972.webp",
  "images/v27/item-gamer-rug-f4b2f862329c.webp",
  "images/v27/item-garage-shelf-92f7e58177bc.webp",
  "images/v27/item-garden-east-4d99e0e64268.webp",
  "images/v27/item-garden-entry-2f81efc20cc3.webp",
  "images/v27/item-garden-front-4dcdec34aad6.webp",
  "images/v27/item-lamp-4dd51f153317.webp",
  "images/v27/item-laundry-shelf-49279a5f9f80.webp",
  "images/v27/item-loungers-44fe81ad0555.webp",
  "images/v27/item-motorbike-79cd1de16e57.webp",
  "images/v27/item-neon-9878d201f5ff.webp",
  "images/v27/item-ottoman-a0d4cc6c1fee.webp",
  "images/v27/item-outdoor-shelf-d9f49f671d47.webp",
  "images/v27/item-outdoor-stove-edcbee24eb68.webp",
  "images/v27/item-palms-c4cf96f73981.webp",
  "images/v27/item-picnic-2806f9d97bab.webp",
  "images/v27/item-pot-1-13114b13be3b.webp",
  "images/v27/item-pot-2-c24f6ae22ef4.webp",
  "images/v27/item-pot-3-7d3fe5a244c1.webp",
  "images/v27/item-pot-4-6d2d5bac475b.webp",
  "images/v27/item-rug-bfbd58ebd828.webp",
  "images/v27/item-sofa-8378c54a6757.webp",
  "images/v27/item-stove-ff1703cc26ea.webp",
  "images/v27/item-table-272d9167da73.webp",
  "images/v27/item-toolbox-2b686f0051d7.webp",
  "images/v27/item-tree-1d6656dcde97.webp",
  "images/v27/item-tropical-e50d99946c8a.webp",
  "images/v27/item-tv-5d908f208aa5.webp",
  "images/v27/item-umbrella-c763def2c275.webp",
  "images/v27/item-upper-cabinets-20719462da9a.webp",
  "images/v27/item-wardrobe-2d5475ec5633.webp",
  "images/v27/item-washer-9e6f078d7819.webp",

  'images/v25/pv-escola-a17496dba4df.webp',
  'images/v26/pv-fliperama-3a13b2d6efbe.webp',
  "images/v24/capa-retrato-fec832b66f78.webp",
  "images/v24/capa-paisagem-6ae27e733aa7.webp",
  "images/v24/vila-noite-256f4581bc6f.webp",
  "images/v24/vila-dia-ce11f91161a8.webp",
  "images/v24/professora-f45674bedfec.webp",
  "images/v24/casa-vazia-977e9d3321dc.webp",
  "images/v24/item-sofa-c7c049c4f456.webp",
  "images/v24/item-table-64110faa7d02.webp",
  "images/v24/item-rug-d16562567f42.webp",
  "images/v24/item-tv-d4ca1784c3e3.webp",
  "images/v24/item-armchair-cb45eb714de3.webp",
  "images/v24/item-ottoman-6eb8c0130449.webp",
  "images/v24/item-air-living-65ca1d792dbc.webp",
  "images/v24/item-dining-9cf7a59b8555.webp",
  "images/v24/item-upper-cabinets-b00b9842a497.webp",
  "images/v24/item-stove-3cefadefee0c.webp",
  "images/v24/item-gamer-bed-88b0dbb8b9a5.webp",
  "images/v24/item-gamer-desk-0b4a1bfb0da9.webp",
  "images/v24/item-gamer-chair-184bbe651cc0.webp",
  "images/v24/item-gamer-rug-ae0e9a7aac1c.webp",
  "images/v24/item-neon-f94ab29ffa40.webp",
  "images/v24/item-air-gamer-673ead801f45.webp",
  "images/v24/item-wardrobe-0e432e4c0849.webp",
  "images/v24/item-bed-bc6a2c6cb069.webp",
  "images/v24/item-fan-7da92db8389a.webp",
  "images/v24/item-lamp-de00fa9dc185.webp",
  "images/v24/item-curtain-9080785b9097.png",
  "images/v24/item-washer-7e278a3c95cb.webp",
  "images/v24/item-laundry-shelf-2e2bfa4b58a0.webp",
  "images/v24/item-car-c395c3d35971.webp",
  "images/v24/item-motorbike-b37ef5070698.webp",
  "images/v24/item-bike-1cffc5ce8a5f.webp",
  "images/v24/item-garage-shelf-c3fa8d73a8c0.webp",
  "images/v24/item-barrel-5ab7c32bbe6c.webp",
  "images/v24/item-toolbox-bd6608540132.webp",
  "images/v24/item-pool-a6f8ffdc38a0.webp",
  "images/v24/item-float-82a5d704a292.webp",
  "images/v24/item-loungers-739b42b406f7.webp",
  "images/v24/item-umbrella-0bd078edb4ff.webp",
  "images/v24/item-barbecue-556065ef7f37.webp",
  "images/v24/item-outdoor-stove-83e33fcf5e4e.webp",
  "images/v24/item-outdoor-shelf-f4fa4a5b0a7a.webp",
  "images/v24/item-picnic-2fa8545893d1.webp",
  "images/v24/item-cooler-95953760d7d0.webp",
  "images/v24/item-tree-9b5967bcd08b.webp",
  "images/v24/item-palms-1e2db2b344c7.webp",
  "images/v24/item-garden-front-75723cfa9bb7.webp",
  "images/v24/item-garden-entry-3a0f70c8af93.webp",
  "images/v24/item-garden-east-ccc64d76f0a4.webp",
  "images/v24/item-pot-1-42dd709d8149.webp",
  "images/v24/item-pot-2-bd92b2a35dc5.webp",
  "images/v24/item-pot-3-fe2ecea43c66.webp",
  "images/v24/item-pot-4-beb2fbe5c964.webp",
  "images/v24/item-pot-5-2279f1e17257.webp",
  "images/v24/item-pot-6-453ad3e4908d.webp",
  "images/v24/item-pot-7-4e58e720004c.webp",
  "images/v24/item-pot-8-dcf3b58118df.webp",
  "images/v24/item-pot-9-e51608055f33.webp",
  "images/v24/item-pot-10-7e295c4301f4.webp",
  "images/v24/item-pot-11-d32841cab516.webp",
  "images/v24/item-tropical-fc6542a63bbd.webp",
  "images/v24/bairro-casa-551115ce2c6f.webp",
  "images/v24/banheiro-9587ff44caca.webp",
  "images/v24/casa-completa-849a242b291a.webp",
  "images/v24/avatar-menino-16da47b66bf7.webp",
  "images/v24/avatar-menina-a07443635f1a.webp",
  "images/v24/pv-cafe-v22-5c4881d92109.webp",
  "images/v24/pv-banco-v23-bc48f0f5b881.webp",
  "images/v24/pv-museu-v23-a96621d2a5a5.webp",
  "images/v24/pv-banco-funcionarios-v23-0b288069809e.webp",
  "images/v24/pv-comercial-bc9c1610e558.webp"
].map(at));
// Installation is deliberately small: don't download rooms, store items or maps.
const CORE=['offline.html','manifest.webmanifest','icons/pv-192.png','icons/pv-512.png','icons/pv-maskable-512.png','icons/apple-touch-icon.png'].map(at);
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE.map(url=>new Request(url,{cache:'reload'})))));
});
const publicResponse=response=>response?.status===200&&!response.redirected&&response.type==='basic';
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  // Migrate only explicitly allowlisted, content-hashed graphics from older game caches.
  // Keep this immutable store across updates, rather than downloading unchanged art again.
  const oldKeys=keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE&&key!==ART_CACHE);
  let art=null;
  try{art=await caches.open(ART_CACHE);}catch{}
  if(art){
   for(const key of oldKeys){
    try{
     const old=await caches.open(key);
     for(const url of IMMUTABLE_SET){
      if(await art.match(url))continue;
      const response=await old.match(url);
      if(publicResponse(response))await art.put(url,response);
     }
     await caches.delete(key);
    }catch{/* Retain the former cache on a storage or migration failure. */}
   }
  }
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||request.headers.has('Range'))return;
 const url=new URL(request.url);
 if(url.origin!==SCOPE.origin)return;
 const isGame=url.pathname===SCOPE.pathname||url.pathname===new URL('index.html',SCOPE).pathname;
 if(request.mode==='navigate'&&isGame){
  // Keep account access checks online; never cache a navigation response.
  event.respondWith(fetch(request,{cache:'no-cache'}).catch(async()=> (await caches.open(CACHE)).match(at('offline.html')).then(r=>r||Response.error())));
  return;
 }
 const immutable=IMMUTABLE_SET.has(url.href);
 if(!immutable&&!STATIC_SET.has(url.href))return;
 let write=Promise.resolve();
 const responseTask=(async()=>{
  const cache=await caches.open(immutable?ART_CACHE:CACHE).catch(()=>null);
  if(immutable&&cache){
   const hit=await cache.match(request).catch(()=>null);
   if(hit)return hit;
  }
  try{
   const response=await fetch(request);
   // Stream the actual image to the renderer without waiting for disk cache writes.
   if(cache&&publicResponse(response))write=cache.put(request,response.clone()).catch(()=>{});
   return response;
  }catch{
   return (cache&&await cache.match(request).catch(()=>null))||Response.error();
  }
 })();
 event.respondWith(responseTask);
 event.waitUntil?.(responseTask.then(()=>write).catch(()=>{}));
});
