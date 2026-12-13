import {collection, doc, onSnapshot, runTransaction, serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js';
import {db} from './firebase.js?v=26';

const home = owner => doc(db, 'marcbookShopping', owner, 'lists', 'home');

export function recordChange(tx, uid, owner, kind) {
  tx.set(doc(home(owner), 'activity', 'latest'), {by:uid, kind, at:serverTimestamp()});
}

// Only the type of editor is shared. An abandoned tab's editing notice expires.
export function observeActivity(uid, owner, node) {
  const editors = collection(home(owner), 'editors');
  const mine = doc(editors, uid);
  const token = crypto.randomUUID();
  let closed = false, announced = '', remote = [], latest;
  const labels = {list:'la llista', catalog:'el catàleg', price:'els preus', recipe:'les receptes', pantry:'el rebost', card:'les targetes de fidelització'};
  function display() {
    if (closed) return;
    const active = remote.find(e => Date.now() - e.at?.toMillis() < 65000);
    if (active && navigator.onLine) node.textContent = 'La teva parella està editant ' + labels[active.kind] + '…';
    else if (latest?.by !== uid && latest?.at) {
      const when = latest.at.toDate().toLocaleString('ca', {day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
      node.textContent = 'La teva parella ha actualitzat ' + labels[latest.kind] + ' · ' + when;
    } else node.textContent = '';
  }
  async function publish(force = false) {
    if (!navigator.onLine || closed) return;
    const dialog = document.querySelector('dialog[open]:not(#product-browser,#loyalty-dialog)');
    const kind = !dialog || document.hidden ? '' : dialog.classList.contains('recipe-dialog') ? 'recipe' : dialog.id === 'catalog-editor' ? 'catalog' : dialog.id === 'price-editor' ? 'price' : 'list';
    if (kind === announced && !(kind && force)) return;
    announced = kind;
    try {
      await runTransaction(db, async tx => {
        const old = await tx.get(mine);
        if (closed || announced !== kind) return;
        if (kind) tx.set(mine, {token, kind, at:serverTimestamp()});
        else if (old.data()?.token === token) tx.delete(mine);
      });
    } catch { if (!closed && announced === kind) announced = ''; }
  }
  const observer = new MutationObserver(() => publish());
  for (const dialog of document.querySelectorAll('dialog')) observer.observe(dialog, {attributes:true, attributeFilter:['open']});
  const refresh = () => { display(); publish(true); };
  const timer = setInterval(refresh, 25000);
  const status = onSnapshot(doc(home(owner),'activity','latest'), s => { latest=s.data(); display(); }, () => {latest=null; display();});
  const presence = onSnapshot(editors, s => {remote=s.docs.filter(d=>d.id!==uid).map(d=>d.data()); display();}, () => {remote=[]; display();});
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('online', refresh);
  window.addEventListener('offline', display);
  return () => {
    closed=true;
    observer.disconnect(); clearInterval(timer); status(); presence();
    document.removeEventListener('visibilitychange',refresh);
    window.removeEventListener('online',refresh); window.removeEventListener('offline',display);
    node.textContent='';
  };
}
