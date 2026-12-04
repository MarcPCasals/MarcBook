import { dailyDelivery } from './firebase.js';
import { pushPublicKey } from './push-key.js';

export function initDailyPush(button, feedback) {
  const supported = navigator.standalone === true && 'serviceWorker' in navigator &&
    'PushManager' in window && 'Notification' in window;
  let account, registration, delivery, subscription, enabled, changing = false;

  function reset() {
    account = null;
    registration = delivery = subscription = null;
    enabled = false;
    button.hidden = true;
  }
  function label() {
    button.textContent = enabled ? 'Desactiva el resum de les 9' : 'Activa el resum de les 9';
  }
  async function unsubscribeDevice() {
    if (!subscription) return;
    await delivery.disable(subscription.endpoint);
    await subscription.unsubscribe();
    subscription = null; enabled = false;
  }
  async function prepare(uid) {
    if (!supported) return;
    account = uid;
    button.hidden = false;
    button.disabled = true;
    try {
      await navigator.serviceWorker.register('./avisos-sw.js', {type:'module'});
      const worker = await navigator.serviceWorker.ready;
      const [saved, local] = await Promise.all([dailyDelivery(uid), worker.pushManager.getSubscription()]);
      if (account !== uid) return;
      registration = worker; delivery = saved; subscription = local;
      enabled = Boolean(local && local.endpoint === saved.endpoint);
    } catch {
      if (account !== uid) return;
      feedback('No s’ha pogut preparar el resum diari. Toca Recarrega per tornar-ho a provar.', true);
    } finally {
      if (account === uid) { button.disabled = !delivery; label(); }
    }
  }
  button.onclick = async () => {
    const uid = account;
    if (!uid || !delivery) return;
    changing = true;
    button.disabled = true;
    try {
      if (enabled) {
        await unsubscribeDevice();
        if (uid !== account) return;
        feedback('Resum diari desactivat.');
      } else {
        if (await Notification.requestPermission() !== 'granted') {
          feedback('Permet les notificacions als ajustos de l’iPhone per rebre el resum.', true);
          return;
        }
        if (account !== uid) return;
        const key = Uint8Array.from(atob(pushPublicKey.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
        const local = await registration.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:key});
        if (account !== uid) return;
        await delivery.enable(local.endpoint);
        if (account !== uid) return;
        subscription = local; enabled = true;
        feedback('Aquest iPhone rebrà el resum a les 9 del matí, hora d’Andorra.');
      }
    } catch {
      if (account === uid) feedback('No s’ha pogut canviar el resum diari. Comprova la connexió i torna-ho a provar.', true);
    } finally {
      changing = false;
      if (account === uid) { button.disabled = false; label(); }
    }
  };
  async function beforeLogout() {
    if (changing) throw new Error('El resum diari s’està actualitzant.');
    // Even when offline, stopping the local subscription prevents later delivery.
    if (subscription) {
      const previous = subscription;
      await previous.unsubscribe();
      subscription = null; enabled = false;
      if (navigator.onLine) delivery.disable(previous.endpoint).catch(() => {});
    }
  }
  return {prepare, reset, beforeLogout};
}
