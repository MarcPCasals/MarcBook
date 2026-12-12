import {key} from './catalog.js';

// Transparent brand assets from alimentacio.andorra2000.ad, river.ad,
// superu.ad and trouverlogo.fr/logo/u-express/ (Wikimedia source).
const logos = new Map([
  ['andorra 2000','andorra-2000.png'],
  ['carrefour andorra 2000','andorra-2000.png'],
  ['carrefour','andorra-2000.png'],
  ['river','river.png'],
  ['river centre comercial','river.png'],
  ['super u','super-u.png'],
  ['super u andorra','super-u.png'],
  ['superu','super-u.png'],
  ['u express','u-express.png'],
  ['u express encamp','u-express.png'],
  ['uexpress encamp','u-express.png']
]);

export function storeLogo(name) {
  const file = logos.get(key(name));
  return file ? new URL('./logos/' + file,import.meta.url).href : undefined;
}
