// Firebase Cloud Messaging: shows push notifications when the app is closed.
try {
  importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js', 'https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');
  firebase.initializeApp({ apiKey: "AIzaSyDY3yl-6DPxORoW34hB1R8hDwSLu-bbdu8", authDomain: "mcneill-budget.firebaseapp.com", projectId: "mcneill-budget", storageBucket: "mcneill-budget.firebasestorage.app", messagingSenderId: "231259680527", appId: "1:231259680527:web:96a7574df30a55774e987a" });
  firebase.messaging();
} catch (e) { /* offline at install – notifications start next time */ }
self.addEventListener('notificationclick', e => {
  const link = (e.notification.data && e.notification.data.FCM_MSG && e.notification.data.FCM_MSG.notification && e.notification.data.FCM_MSG.notification.click_action) || self.registration.scope;
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => { for (const w of ws) { if (w.url.startsWith(self.registration.scope)) { w.focus(); return w.navigate ? w.navigate(link) : null; } } return clients.openWindow(link); }));
});
// Caches the app's own files so it opens offline. Firebase sign-in and data
// requests (other domains) are never cached here – Firestore keeps its own offline copy.
const CACHE = 'mcneill-budget-fb-v14';
const FILES = ['./', './index.html', './config.js', './extras.js', './extras2.js', './extras3.js', './pdfparse.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/__/')) return;
  e.respondWith(
    fetch(e.request).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
