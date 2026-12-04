// Empty Web Push wakes the iPhone. The phone reads its own counts from Firestore.
import { createPrivateKey, sign } from 'node:crypto';

const {channel, key} = JSON.parse(process.env.DAILY_PUSH_SENDER);
if (!/^[a-f0-9]{64}$/.test(channel)) throw new Error('Invalid delivery configuration');
const root = 'https://firestore.googleapis.com/v1/projects/checklist-7cdaf/databases/(default)/documents/marcbookDailyPush';
const address = root + '/' + channel;
const get = () => fetch(address, {redirect:'error', signal:AbortSignal.timeout(15000)});
let record = await get();
if (record.status === 404) {
  const init = await fetch(root + '?documentId=' + channel, {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({fields:{endpoint:{stringValue:''}}}),
  });
  if (!init.ok && init.status !== 409) throw new Error('Could not initialise delivery: ' + init.status);
  record = await get();
}
if (!record.ok) throw new Error('Could not read delivery settings: ' + record.status);
const {fields, updateTime} = await record.json();
const endpoint = fields.endpoint.stringValue;
if (!endpoint || process.env.CHECK_ONLY === 'true') {
  console.log(endpoint ? 'Delivery configuration verified.' : 'Ready for the iPhone to subscribe.');
} else {
  const url = new URL(endpoint);
  if (url.protocol !== 'https:' || !/(^|\.)push\.apple\.com$/.test(url.hostname) || url.port || url.username || url.password)
    throw new Error('Unexpected push service');
  const encode = data => Buffer.from(JSON.stringify(data)).toString('base64url');
  const claims = {aud:url.origin, exp:Math.floor(Date.now()/1000) + 3600, sub:'https://marcpcasals.github.io/MarcBook/Personal/tasques/'};
  const unsigned = encode({typ:'JWT',alg:'ES256'}) + '.' + encode(claims);
  const signature = sign('sha256', Buffer.from(unsigned), {key:createPrivateKey({key,format:'jwk'}),dsaEncoding:'ieee-p1363'}).toString('base64url');
  const publicKey = Buffer.concat([Buffer.from([4]),Buffer.from(key.x,'base64url'),Buffer.from(key.y,'base64url')]).toString('base64url');
  const sent = await fetch(url, {method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{Authorization:'vapid t=' + unsigned + '.' + signature + ', k=' + publicKey, TTL:'14400', Urgency:'normal', Topic:'resum-diari'}});
  if (sent.status === 404 || sent.status === 410) {
    const clear = await fetch(address + '?currentDocument.updateTime=' + encodeURIComponent(updateTime), {
      method:'PATCH', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({fields:{endpoint:{stringValue:''}}}),
    });
    if (!clear.ok && clear.status !== 409 && clear.status !== 412) throw new Error('Could not clear expired subscription');
    console.log('The device must subscribe again.');
  } else {
    if (!sent.ok) throw new Error('Apple push service returned ' + sent.status);
    console.log('Daily notification accepted by Apple.');
  }
}
