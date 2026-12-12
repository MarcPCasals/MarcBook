import { demo, pushDevice } from "./store.js";

// Set the production URL only after deploying the Web Push functions.
const pushKeyUrl = demo ? "./push-key" : null;

export function deviceAlerts(button, status) {
  button.closest(".device-settings").hidden = !pushKeyUrl;
  const supported =
    window.isSecureContext &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;
  let account,
    registration,
    sub,
    enabled = false,
    busy = false,
    publicKey;
  const label = () => {
    button.textContent = enabled
      ? "Desactiva els avisos en aquest dispositiu"
      : "Activa els avisos en aquest dispositiu";
  };
  function reset() {
    account = null;
    registration = null;
    sub = null;
    enabled = false;
    publicKey = null;
    button.disabled = true;
    status.textContent = "";
    label();
  }
  async function prepare(uid, room) {
    if (!pushKeyUrl) return;
    if (account?.uid === uid) {
      account.room = room;
      return;
    }
    reset();
    const current = { uid, room };
    account = current;
    if (!supported) {
      button.hidden = true;
      status.textContent =
        "A l’iPhone o l’iPad, afegeix Àgora a la pantalla d’inici i obre-la des d’allà. En altres dispositius, fes servir un navegador compatible amb Web Push.";
      return;
    }
    button.hidden = false;
    try {
      await navigator.serviceWorker.register("./avisos-sw.js");
      const reg = await navigator.serviceWorker.ready;
      let local = await reg.pushManager.getSubscription();
      if (local && localStorage.getItem("agoraPushOwner") !== uid) {
        await local.unsubscribe();
        local = null;
      }
      const stored = local && (await (await pushDevice(uid, local)).exists());
      if (account !== current) return;
      registration = reg;
      sub = local;
      enabled = Boolean(stored);
      // Fetch before the tap so the permission prompt follows the user's gesture.
      const response = await fetch(pushKeyUrl);
      if (!response.ok) throw Error();
      const key = (await response.json()).publicKey;
      if (!/^[A-Za-z0-9_-]{87}$/.test(key)) throw Error();
      if (account !== current) return;
      publicKey = Uint8Array.from(
        atob(key.replace(/-/g, "+").replace(/_/g, "/")),
        (c) => c.charCodeAt(0),
      );
      button.disabled = false;
      label();
      status.textContent = enabled
        ? "Aquest dispositiu rep avisos amb Àgora tancada."
        : "Pots rebre un avís fins i tot amb Àgora tancada.";
    } catch {
      if (account === current) {
        label();
        button.disabled = false;
        status.textContent =
          "No s’ha pogut preparar el servei d’avisos. Torna-ho a provar.";
      }
    }
  }
  async function remove(current) {
    if (!sub) return;
    const local = sub;
    const device = await pushDevice(current.uid, local);
    if (
      !(await local.unsubscribe()) &&
      (await registration.pushManager.getSubscription())
    )
      throw Error();
    sub = null;
    enabled = false;
    localStorage.removeItem("agoraPushOwner");
    device.remove().catch(() => {});
  }
  button.onclick = async () => {
    const current = account;
    if (!current || busy) return;
    if (!publicKey && !enabled) {
      reset();
      await prepare(current.uid, current.room);
      return;
    }
    busy = true;
    button.disabled = true;
    try {
      if (enabled) {
        await remove(current);
        status.textContent = "Avisos desactivats en aquest dispositiu.";
      } else {
        if ((await Notification.requestPermission()) !== "granted") {
          status.textContent =
            "Permet les notificacions als ajustos del dispositiu per activar els avisos.";
          return;
        }
        if (account !== current) return;
        let local;
        try {
          local = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: publicKey,
          });
        } catch {
          status.textContent =
            "El navegador no ha pogut registrar aquest dispositiu al servei de notificacions. Comprova la connexió i el permís de notificacions.";
          return;
        }
        if (account !== current) {
          await local.unsubscribe();
          return;
        }
        sub = local;
        try {
          await (await pushDevice(current.uid, local)).save(current.room);
        } catch {
          await local.unsubscribe();
          sub = null;
          throw Error();
        }
        localStorage.setItem("agoraPushOwner", current.uid);
        enabled = true;
        status.textContent = "Aquest dispositiu rep avisos amb Àgora tancada.";
      }
    } catch {
      if (account === current)
        status.textContent =
          "No s’ha pogut canviar la subscripció. Comprova els permisos i torna-ho a provar.";
    } finally {
      busy = false;
      if (account === current) {
        button.disabled = false;
        label();
      }
    }
  };
  return {
    prepare,
    reset,
    beforeLogout: async () => {
      if (busy) throw Error();
      if (account && sub) await remove(account);
    },
  };
}
