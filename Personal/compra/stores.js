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

// Original image size followed by the symbol's viewport (x, y, width, height).
// Keep the original transparent artwork; show its compact mark in small buttons.
const symbols = {
  'andorra-2000.png':[800,265,565,22,210,144],
  'super-u.png':[358,106,274,0,84,84],
  'u-express.png':[1024,309,0,0,325,309],
  'river.png':[500,500,0,0,500,500]
};
export const storeSymbol = name => symbols[logos.get(key(name))];
