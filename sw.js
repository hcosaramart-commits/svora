const CACHE='sv-shell-v7';
const ASSETS=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-180.png','./logo.png'];
self.addEventListener('install',function(e){
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(ASSETS)}).catch(function(){}));
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){return k!==CACHE}).map(function(k){return caches.delete(k)}));
  }).then(function(){return self.clients.claim()}));
});
self.addEventListener('fetch',function(e){
  const r=e.request;
  if(r.method!=='GET')return;
  let url;
  try{url=new URL(r.url)}catch(err){return}
  if(url.origin!==self.location.origin)return;
  if(r.mode==='navigate'){
    e.respondWith(fetch(r).then(function(res){
      const copy=res.clone();
      caches.open(CACHE).then(function(c){c.put(r,copy)});
      return res;
    }).catch(function(){return caches.match('./index.html').then(function(hit){return hit||caches.match('./')})}));
    return;
  }
  e.respondWith(caches.match(r).then(function(hit){
    if(hit)return hit;
    return fetch(r).then(function(res){
      if(res&&res.ok){const copy=res.clone();caches.open(CACHE).then(function(c){c.put(r,copy)})}
      return res;
    });
  }));
});
