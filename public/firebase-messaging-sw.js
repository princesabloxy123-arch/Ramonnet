/* eslint-disable no-undef */
// Firebase Cloud Messaging Service Worker — Ramon Pablo K9
// Handles background FCM push notifications and click navigation.

try {
  importScripts('https://www.gstatic.com/firebasejs/11.10.0/firebase-app-compat.js');
  importScripts('https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging-compat.js');

  firebase.initializeApp({
    apiKey: 'AIzaSyDnyj2cecuJ4_ua-oPtSBKqsVj5lxIJ5Ms',
    authDomain: 'dazzling-decorator-x01dl.firebaseapp.com',
    projectId: 'dazzling-decorator-x01dl',
    storageBucket: 'dazzling-decorator-x01dl.firebasestorage.app',
    messagingSenderId: '990966506864',
    appId: '1:990966506864:web:13d37265df020b0b239bb5',
  });

  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    const title =
      (payload && payload.notification && payload.notification.title) ||
      (payload && payload.data && payload.data.title) ||
      'Ramon Pablo K9 · Nova Atualização';
    const body =
      (payload && payload.notification && payload.notification.body) ||
      (payload && payload.data && payload.data.body) ||
      'Confira a novidade no painel de adestramento K9.';
    const targetUrl =
      (payload && payload.data && payload.data.url) || '/';

    self.registration.showNotification(title, {
      body,
      icon: '/assets/aistudio/FB_IMG_1795444847091_f8834b5c.jpg',
      badge: '/assets/aistudio/FB_IMG_1795444853181_cbbba68a.jpg',
      tag: (payload && payload.data && payload.data.tag) || 'ramon-k9-fcm',
      data: { url: targetUrl },
    });
  });
} catch (err) {
  // Service worker still handles local showNotification & click events cleanly
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification && event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
