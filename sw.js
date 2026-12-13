const CACHE_NAME="gift-log-shell-v50";
const APP_SHELL=["./","./index.html","./manifest.webmanifest","./icon.svg?v=2"];
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(APP_SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim()))});
self.addEventListener("push",event=>{
 let data={};try{data=event.data?event.data.json():{}}catch(_){data={title:"いただき物管理",body:"新しい記録が登録されました。"}}
 const title=data.title||"いただき物管理";
 const options={body:data.body||"新しいいただき物が登録されました。",icon:"./icon.svg",badge:"./icon.svg",tag:data.tag||"gift-log-new",data:{url:data.url||"./"}};
 event.waitUntil(self.registration.showNotification(title,options));
});
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 const target=new URL(event.notification.data?.url||"./",self.location.origin).href;
 event.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(list=>{
  for(const client of list){if(client.url.startsWith(self.location.origin)&&"focus" in client){client.navigate(target);return client.focus()}}
  return clients.openWindow(target);
 }));
});
self.addEventListener("fetch",event=>{const request=event.request;if(request.method!=="GET")return;const url=new URL(request.url);if(url.origin!==self.location.origin)return;if(request.mode==="navigate"){event.respondWith(fetch(request).then(response=>{const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put("./index.html",copy));return response}).catch(()=>caches.match("./index.html")));return;}event.respondWith(caches.match(request).then(cached=>cached||fetch(request)));});