self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow('/');
    })
  );
});
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request));
});

let swNotificationPlan = null;

function readPlanFromIDB() {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open('yours_notify_db', 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('notify_store')) {
          db.createObjectStore('notify_store');
        }
      };
      req.onsuccess = (e) => {
        const db = e.target.result;
        const tx = db.transaction('notify_store', 'readonly');
        const getReq = tx.objectStore('notify_store').get('current_plan');
        getReq.onsuccess = () => resolve(getReq.result || null);
        getReq.onerror = () => resolve(null);
      };
      req.onerror = () => resolve(null);
    } catch (err) {
      resolve(null);
    }
  });
}

function writePlanToIDB(plan) {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open('yours_notify_db', 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('notify_store')) {
          db.createObjectStore('notify_store');
        }
      };
      req.onsuccess = (e) => {
        const db = e.target.result;
        const tx = db.transaction('notify_store', 'readwrite');
        tx.objectStore('notify_store').put(plan, 'current_plan');
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      };
      req.onerror = () => resolve();
    } catch (err) {
      resolve();
    }
  });
}

async function checkAndFireSWNotifications() {
  const plan = swNotificationPlan || (await readPlanFromIDB());
  if (!plan || !plan.enabled || !Array.isArray(plan.triggers)) return;

  const nowMs = Date.now();
  const sentMap = plan.sentMap || {};
  let updated = false;

  for (const item of plan.triggers) {
    if (sentMap[item.key]) continue;
    if (nowMs >= item.triggerMs && nowMs < item.expireMs) {
      sentMap[item.key] = nowMs;
      updated = true;

      await self.registration.showNotification(item.title, {
        body: item.body,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: `${item.key}_${nowMs}`,
        renotify: true,
        vibrate: [200, 100, 200],
        data: { url: '/', notifyKey: item.key }
      });

      const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of clientList) {
        client.postMessage({ type: 'SW_NOTIFICATION_SENT', key: item.key });
      }
    }
  }

  if (updated) {
    plan.sentMap = sentMap;
    swNotificationPlan = plan;
    await writePlanToIDB(plan);
  }
}

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SYNC_NOTIFICATION_PLAN') {
    swNotificationPlan = event.data.payload;
    event.waitUntil(
      writePlanToIDB(swNotificationPlan).then(() => checkAndFireSWNotifications())
    );
  }
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'yours-task-reminder-check') {
    event.waitUntil(checkAndFireSWNotifications());
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow('/');
    })
  );
});
