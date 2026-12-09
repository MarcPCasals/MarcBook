import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js';
import { initializeAuth, indexedDBLocalPersistence } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js';
import { config, appName } from './firebase-config.js';

const appUrl = new URL('./', self.location.href).href;
const auth = initializeAuth(initializeApp(config, appName), {persistence:indexedDBLocalPersistence});

const andorraDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Europe/Andorra', year:'numeric', month:'2-digit', day:'2-digit',
});

async function pendingSummary(today, signal) {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return null;
  const token = await user.getIdToken();
  const root = 'https://firestore.googleapis.com/v1/projects/' + config.projectId + '/databases/(default)/documents';
  const response = await fetch(root + '/marcbookTasks/' + encodeURIComponent(user.uid) + ':runQuery', {
    method:'POST', headers:{Authorization:'Bearer ' + token, 'Content-Type':'application/json'}, signal,
    body:JSON.stringify({structuredQuery:{
      from:[{collectionId:'tasks'}], select:{fields:['menu', 'due', 'title'].map(fieldPath => ({fieldPath}))},
      where:{fieldFilter:{field:{fieldPath:'done'}, op:'EQUAL', value:{booleanValue:false}}},
    }}),
  });
  if (!response.ok) throw new Error('No s’ha pogut llegir el recompte.');
  const counts = {personal:0, feina:0};
  const dueToday = [];
  for (const row of await response.json()) {
    const fields = row.document?.fields;
    const menu = fields?.menu?.stringValue;
    if (!Object.hasOwn(counts, menu)) continue;
    counts[menu]++;
    if (fields.due?.stringValue === today) {
      const title = fields.title?.stringValue?.trim();
      if (title) dueToday.push(title);
    }
  }
  if (auth.currentUser?.uid !== user.uid) return null;
  dueToday.sort((a, b) => a.localeCompare(b, 'ca', {numeric:true}));
  return {counts, dueToday};
}

async function showDailySummary() {
  const today = andorraDate.format(new Date());
  const controller = new AbortController();
  let timer;
  let summary;
  try {
    summary = await Promise.race([
      pendingSummary(today, controller.signal),
      new Promise(resolve => { timer = setTimeout(() => { controller.abort(); resolve(null); }, 5000); }),
    ]);
  } catch { /* Use the generic notification when the private list is unavailable. */ }
  finally { clearTimeout(timer); }
  let heading = 'Resum de les 9 · Les meves tasques';
  let body = 'Obre la llista per consultar les tasques pendents.';
  if (summary) {
    const {counts, dueToday} = summary;
    if (dueToday.length) {
      heading = dueToday.length === 1 ? 'Avui venç una tasca' : 'Avui vencen ' + dueToday.length + ' tasques';
      body = dueToday.slice(0, 3).join(' · ');
      if (dueToday.length > 3) body += ' · +' + (dueToday.length - 3) + ' més';
    } else {
      body = counts.personal + counts.feina
        ? 'Vida personal: ' + counts.personal + ' · Feina: ' + counts.feina
        : 'Avui no tens cap tasca pendent.';
    }
  }
  await self.registration.showNotification(heading, {
    body, icon:new URL('./tasques-192.png', appUrl).href,
    tag:'resum-' + today,
  });
  if (summary && navigator.setAppBadge) await navigator.setAppBadge(summary.counts.personal + summary.counts.feina);
}
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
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
