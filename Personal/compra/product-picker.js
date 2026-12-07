import {key, suggestions} from './catalog.js?v=11';

export function productPicker(input, products, select) {
  const wrap = document.createElement('div');
  wrap.className = 'product-picker';
  input.before(wrap);
  wrap.append(input);
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.textContent = '⌄';
  toggle.setAttribute('aria-label','Mostra els productes del catàleg');
  const list = document.createElement('div');
  list.id = input.id + '-options';
  list.className = 'product-options';
  list.setAttribute('role','listbox');
  list.setAttribute('aria-label','Productes del catàleg');
  list.hidden = true;
  wrap.append(toggle,list);
  input.removeAttribute('list');
  input.setAttribute('role','combobox');
  input.setAttribute('aria-autocomplete','list');
  input.setAttribute('aria-controls',list.id);
  input.setAttribute('aria-expanded','false');
  let index = -1;

  function close() {
    list.hidden = true;
    index = -1;
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
  }
  function choose(name) {
    input.value = name;
    close();
    select(name);
    input.focus();
  }
  function show(all = false) {
    if (input.readOnly || input.disabled) { close(); return; }
    const entries = new Map(products().map(name => [key(name),{name}]));
    const names = all || !input.value.trim()
      ? [...entries.values()].sort((a,b)=>a.name.localeCompare(b.name,'ca'))
      : suggestions(entries,input.value);
    list.replaceChildren();
    index = -1;
    input.removeAttribute('aria-activedescendant');
    for (const {name} of names) {
      const option = document.createElement('button');
      option.type = 'button';
      option.id = list.id + '-' + list.childElementCount;
      option.textContent = name;
      option.setAttribute('role','option');
      option.setAttribute('aria-selected','false');
      option.onpointerdown = event => event.preventDefault();
      option.onclick = () => choose(name);
      list.append(option);
    }
    if (!names.length) {
      const empty = document.createElement('p');
      empty.textContent = 'Cap producte del catàleg coincideix.';
      list.append(empty);
    }
    list.hidden = false;
    input.setAttribute('aria-expanded','true');
  }
  input.addEventListener('input',()=>show());
  input.addEventListener('focus',()=>show());
  input.addEventListener('blur',event=>{
    if (!wrap.contains(event.relatedTarget)) close();
  });
  input.addEventListener('keydown',event=>{
    if (event.key === 'Escape' && !list.hidden) {
      event.preventDefault(); event.stopPropagation(); close(); return;
    }
    const options = [...list.querySelectorAll('[role=option]')];
    if (event.key === 'Enter' && !list.hidden && index >= 0) {
      event.preventDefault(); choose(options[index].textContent); return;
    }
    if (!['ArrowDown','ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    if (list.hidden) { show(); return; }
    if (!options.length) return;
    index = (index + (event.key === 'ArrowDown' ? 1 : options.length - 1) + options.length) % options.length;
    options.forEach((option,i)=>option.setAttribute('aria-selected',String(i===index)));
    input.setAttribute('aria-activedescendant', options[index].id);
    options[index].scrollIntoView({block:'nearest'});
  });
  toggle.onclick = () => {
    if (list.hidden) { input.focus(); show(true); }
    else close();
  };
  document.addEventListener('pointerdown',event=>{if(!wrap.contains(event.target))close();});
  return {close, refresh() {
    toggle.disabled = input.disabled || input.readOnly;
    if (!list.hidden) show();
  }};
}
