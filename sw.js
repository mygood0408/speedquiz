// 첫 접속에 앱과 그림을 모두 저장 → 이후 인터넷 없이 동작
importScripts('words.js');
const CACHE = 'sq-v5';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'games.js', 'words.js', 'manifest.json', 'icon.svg'];
const PICS = [...new Set(Object.values(TOPICS).flat().flatMap(w => w.pics)), FLUENT + 'Collision/3D/collision_3d.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  // 그림 하나가 실패해도 설치는 계속 (실패한 그림은 처음 볼 때 다시 저장)
  e.waitUntil(caches.open(CACHE).then(c => Promise.all([...SHELL, ...PICS].map(u => c.add(u).catch(() => {})))));
});

// 새 버전이 켜지면 예전 저장본은 지운다
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const own = new URL(req.url).origin === location.origin && !req.url.includes('/img/');
  const net = () => fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  });
  // 앱 파일은 새 것 우선, 그림은 저장본 우선
  e.respondWith(own
    ? net().catch(() => caches.match(req, { ignoreSearch: true }))
    : caches.match(req, { ignoreVary: true }).then(hit => hit || net()));
});
