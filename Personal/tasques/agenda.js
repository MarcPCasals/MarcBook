const localDate = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Andorra', year:'numeric', month:'2-digit', day:'2-digit'});
const format = options => new Intl.DateTimeFormat('ca', {timeZone:'UTC', ...options});
const fullDate = format({dateStyle:'full'});
const monthYear = format({month:'long', year:'numeric'});
const month = format({month:'short'});
const dayMonth = format({day:'numeric', month:'short'});
const dayLabels = ['Dl', 'Dt', 'Dc', 'Dj', 'Dv', 'Ds', 'Dg'];

function plusDays(date, delta) {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + delta);
  return copy;
}
function monday(date) { return plusDays(date, -((date.getUTCDay() + 6) % 7)); }
function dateKey(date) { return date.toISOString().slice(0, 10); }

export function initAgenda(onChange) {
  const byId = id => document.getElementById(id);
  const days = byId('week-days');
  const allDays = byId('all-days');
  const weekdays = byId('month-weekdays');
  const viewButtons = document.querySelectorAll('.calendar-views [data-view]');
  let today, anchor, selected = '', view = 'week';

  for (const name of dayLabels) {
    const label = document.createElement('span');
    label.textContent = name;
    weekdays.append(label);
  }

  function firstOfMonth(date, offset = 0) {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1));
  }
  function periodStart(date) {
    return view === 'month' ? firstOfMonth(date) : monday(date);
  }
  function paintCalendar() {
    const monthly = view === 'month';
    const start = periodStart(anchor);
    const end = monthly ? plusDays(firstOfMonth(start, 1), -1) : plusDays(start, 6);
    byId('week-title').textContent = monthly || start.getUTCMonth() === end.getUTCMonth()
      ? monthYear.format(end) : dayMonth.formatRange(start, end);
    byId('prev-week').setAttribute('aria-label', monthly ? 'Mes anterior' : 'Setmana anterior');
    byId('next-week').setAttribute('aria-label', monthly ? 'Mes següent' : 'Setmana següent');
    for (const button of viewButtons) button.setAttribute('aria-pressed', String(button.dataset.view === view));
    weekdays.hidden = !monthly;
    days.dataset.view = view;
    const buttons = [];
    const count = monthly ? end.getUTCDate() : 7;
    for (let i = 0; i < count; i++) {
      const date = plusDays(start, i);
      const key = dateKey(date);
      const button = document.createElement('button');
      button.dataset.date = key;
      button.setAttribute('aria-label', fullDate.format(date));
      if (key === today) button.setAttribute('aria-current', 'date');
      if (monthly && i === 0) button.style.gridColumnStart = String((date.getUTCDay() + 6) % 7 + 1);
      if (!monthly) {
        const weekday = document.createElement('span');
        weekday.textContent = dayLabels[i];
        button.append(weekday);
      }
      const number = document.createElement('b');
      number.textContent = date.getUTCDate();
      button.append(number);
      buttons.push(button);
    }
    days.replaceChildren(...buttons);
    updateSelection();
  }
  function updateSelection() {
    for (const day of days.children) day.setAttribute('aria-pressed', String(day.dataset.date === selected));
    allDays.setAttribute('aria-pressed', String(!selected));
    byId('list-date').textContent = selected ? fullDate.format(new Date(selected)) : '';
  }
  function select(key) {
    selected = key;
    updateSelection();
    onChange();
  }
  function movePeriod(delta) {
    if (view === 'month') {
      const lastDay = plusDays(firstOfMonth(anchor, delta + 1), -1).getUTCDate();
      const next = firstOfMonth(anchor, delta);
      next.setUTCDate(Math.min(anchor.getUTCDate(), lastDay));
      anchor = next;
    } else {
      anchor = plusDays(anchor, 7 * delta);
    }
    if (selected) selected = dateKey(anchor);
    paintCalendar();
    onChange();
  }
  function refresh() {
    const current = localDate.format(new Date());
    if (today === current) return;
    const following = !anchor || (!selected && dateKey(periodStart(anchor)) === dateKey(periodStart(new Date(today))));
    today = current;
    const date = new Date(current);
    byId('today-label').textContent = fullDate.format(date);
    byId('leaf-month').textContent = month.format(date).replace(/\.$/, '');
    byId('leaf-day').textContent = date.getUTCDate();
    byId('leaf-day').parentElement.hidden = false;
    if (following) anchor = date;
    paintCalendar();
  }
  refresh();
  days.onclick = event => {
    const day = event.target.closest('[data-date]');
    if (!day) return;
    anchor = new Date(day.dataset.date);
    select(day.dataset.date);
    if (view === 'month' && matchMedia('(max-width: 40rem)').matches) {
      byId('list').scrollIntoView({block:'nearest'});
    }
  };
  for (const button of viewButtons) button.onclick = () => {
    if (view === button.dataset.view) return;
    view = button.dataset.view;
    paintCalendar();
    onChange();
  };
  allDays.onclick = () => select('');
  byId('prev-week').onclick = () => movePeriod(-1);
  byId('next-week').onclick = () => movePeriod(1);
  byId('this-week').onclick = () => {
    refresh();
    anchor = new Date(today);
    selected = today;
    paintCalendar();
    onChange();
  };
  return {
    get selected() { return selected; },
    refresh() { refresh(); onChange(); },
    reset() { selected = ''; anchor = new Date(today); paintCalendar(); },
    markDates(tasks) {
      const dates = new Set(tasks.map(task => task.due));
      for (const day of days.children) {
        const hasTasks = dates.has(day.dataset.date);
        day.classList.toggle('has-tasks', hasTasks);
        if (hasTasks) day.setAttribute('aria-description', 'Hi ha tasques amb aquesta data límit.');
        else day.removeAttribute('aria-description');
      }
    },
  };
}
