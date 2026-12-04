export const fallback = 'Per classificar';
export const menus = {
  personal: ['Mudança', 'Compra de neteja', 'Rebost', 'Casa i gestions', 'Plans i encàrrecs', fallback],
  feina: ['Aquesta setmana', 'CFN', 'Projecte Integrador', 'Tutoria', 'Eines docents i TICE', fallback],
};

export function keyFor({menu, category, title}) {
  return JSON.stringify([menu, category, title.trim().normalize('NFC').replace(/\s+/g, ' ').toLocaleLowerCase('ca')]);
}

export function parseList(source, menu) {
  let category = fallback;
  const items = new Map();
  for (const line of source.split(/\r?\n/)) {
    const heading = line.trim().match(/^#{1,6}\s+(.+)$/);
    if (heading) {
      category = menus[menu].find(name => name.localeCompare(heading[1], 'ca', {sensitivity:'base'}) === 0) || fallback;
      continue;
    }
    const entry = line.match(/^\s*[-*+]\s+\[([ xX])\]\s+(.+?)\s*$/);
    if (!entry || !entry[2].trim()) continue;
    const item = {menu, category, title:entry[2].trim(), done:entry[1].toLowerCase() === 'x', due:''};
    if (item.title.length > 500) throw new Error('Hi ha un títol de més de 500 caràcters. Escurça’l abans d’importar.');
    const key = keyFor(item);
    if (items.get(key)?.done) item.done = true;
    items.set(key, item);
  }
  if (items.size > 200) throw new Error('Tria com a màxim 200 tasques per importació.');
  return [...items.values()];
}
