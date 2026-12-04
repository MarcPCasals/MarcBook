import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js';
import { initializeAuth, indexedDBLocalPersistence } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js';
import { config, appName } from './firebase-config.js';

const appUrl = new URL('./', self.location.href).href;
const auth = initializeAuth(initializeApp(config, appName), {persistence:indexedDBLocalPersistence});

async function pendingCounts(signal) {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return null;
  const token = await user.getIdToken();
  const root = 'https://firestore.googleapis.com/v1/projects/' + config.projectId + '/databases/(default)/documents';
  const response = await fetch(root + '/marcbookTasks/' + encodeURIComponent(user.uid) + ':runQuery', {
    method:'POST', headers:{Authorization:'Bearer ' + token, 'Content-Type':'application/json'}, signal,
    body:JSON.stringify({structuredQuery:{
      from:[{collectionId:'tasks'}], select:{fields:[{fieldPath:'menu'}]},
      where:{fieldFilter:{field:{fieldPath:'done'}, op:'EQUAL', value:{booleanValue:false}}},
    }}),
  });
  if (!response.ok) throw new Error('No s’ha pogut llegir el recompte.');
  const counts = {personal:0, feina:0};
  for (const row of await response.json()) {
    const menu = row.document?.fields?.menu?.stringValue;
    if (Object.hasOwn(counts, menu)) counts[menu]++;
  }
  return counts;
}

async function showDailySummary() {
  const controller = new AbortController();
  let timer;
  let counts;
  try {
    counts = await Promise.race([
      pendingCounts(controller.signal),
      new Promise(resolve => { timer = setTimeout(() => { controller.abort(); resolve(null); }, 5000); }),
    ]);
  } catch { /* An unavailable session must not expose an earlier account's counts. */ }
  finally { clearTimeout(timer); }
  let body = 'Obre la llista per consultar les tasques pendents.';
  if (counts) body = counts.personal + counts.feina
    ? 'Vida personal: ' + counts.personal + ' · Feina: ' + counts.feina
    : 'Avui no tens cap tasca pendent.';
  await self.registration.showNotification('Resum de les 9 · Les meves tasques', {
    body, icon:new URL('./tasques-192.png', appUrl).href,
    tag:'resum-' + new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Andorra'}).format(new Date()),
  });
  if (counts && navigator.setAppBadge) await navigator.setAppBadge(counts.personal + counts.feina);
}
self.addEventListener('push', event => event.waitUntil(showDailySummary()));
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type:'window', includeUncontrolled:true});
    const openApp = windows.find(client => {
      const url = new URL(client.url);
      return url.origin === self.location.origin && url.pathname === new URL(appUrl).pathname;
    });
    return openApp ? openApp.focus() : self.clients.openWindow(appUrl);
  })());
});
