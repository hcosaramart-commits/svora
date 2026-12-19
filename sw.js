const CACHE='sv-shell-v8';
const ASSETS=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-180.png','./logo.png','./saif.mp3'];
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

self.addEventListener('push',function(e){
  var d={};
  try{d=e.data?e.data.json():{}}catch(err){d={}}
  var title=d.title||'SV';
  var body=d.body||'Nouvelle activite sur SV';
  e.waitUntil(self.registration.showNotification(title,{
    body:body,
    icon:'./icon-192.png',
    badge:'./icon-192.png',
    data:{url:d.url||'./'},
    vibrate:[80,40,80]
  }));
});
self.addEventListener('notificationclick',function(e){
  e.notification.close();
  var url=(e.notification.data&&e.notification.data.url)||'./';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(list){
    for(var i=0;i<list.length;i++){var c=list[i];if('focus' in c){try{c.navigate(url)}catch(err){}return c.focus()}}
    if(self.clients.openWindow)return self.clients.openWindow(url);
  }));
});
