import {collection,doc,onSnapshot,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js';
import {db} from './firebase.js?v=26';
import {list,hashId,ProductError} from './shopping-refs.js?v=26';
import {storeName,storeKey} from './stores.js?v=36';
import {validCardPhoto} from './card-photo.js?v=35';
import {recordChange} from './activity.js?v=35';

const cards = (uid,owner) => collection(list(uid,owner,'home'),'cards');
export function watchCards(uid,owner,next,error) {
  return onSnapshot(cards(uid,owner),{includeMetadataChanges:true},snapshot => {
    if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) {
      next(snapshot.docs.map(d=>({...d.data(),updatedAt:d.data().updatedAt.toMillis()})));
    }
  },error);
}

export async function changeCard(uid,owner,store,original,photo) {
  store = storeName(store);
  if (!store || store.length > 100 || photo !== null && !validCardPhoto(photo)) throw new ProductError('Revisa el supermercat i la foto de la targeta.');
  const ref = doc(cards(uid,owner),await hashId(storeKey(store)));
  const version = crypto.randomUUID();
  await runTransaction(db,async tx => {
    const saved = (await tx.get(ref)).data();
    if ((saved?.version ?? null) !== (original?.version ?? null)) throw new ProductError('La targeta ha canviat en un altre dispositiu. Torna-la a obrir abans de canviar-la.');
    if (photo === null) tx.delete(ref);
    else tx.set(ref,{store,photo,version,updatedAt:serverTimestamp()});
    recordChange(tx,uid,owner,'card');
  });
  return photo === null ? null : {store,photo,version,updatedAt:Date.now()};
}
