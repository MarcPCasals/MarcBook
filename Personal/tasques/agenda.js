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
  let today, start, selected = '';

  function paintWeek() {
    const end = plusDays(start, 6);
    byId('week-title').textContent = start.getUTCMonth() === end.getUTCMonth()
      ? monthYear.format(end) : dayMonth.formatRange(start, end);
    days.replaceChildren(...dayLabels.map((label, i) => {
      const date = plusDays(start, i);
      const key = dateKey(date);
      const button = document.createElement('button');
      button.dataset.date = key;
      button.setAttribute('aria-label', fullDate.format(date));
      if (key === today) button.setAttribute('aria-current', 'date');
      const weekday = document.createElement('span');
      weekday.textContent = label;
      const number = document.createElement('b');
      number.textContent = date.getUTCDate();
      button.append(weekday, number);
      return button;
    }));
    updateSelection();
  }
  function updateSelection() {
    for (const day of days.children) day.setAttribute('aria-pressed', String(day.dataset.date === selected));
    allDays.setAttribute('aria-pressed', String(!selected));
  }
  function select(key) {
    selected = key;
    updateSelection();
    onChange();
  }
  function moveWeek(delta) {
    start = plusDays(start, delta);
    if (selected) selected = dateKey(plusDays(new Date(selected), delta));
    paintWeek();
    onChange();
  }
  function refresh() {
    const current = localDate.format(new Date());
    if (today === current) return;
    const following = !start || (!selected && dateKey(start) === dateKey(monday(new Date(today))));
    today = current;
    const date = new Date(current);
    byId('today-label').textContent = fullDate.format(date);
    byId('leaf-month').textContent = month.format(date).replace(/\.$/, '');
    byId('leaf-day').textContent = date.getUTCDate();
    byId('leaf-day').parentElement.hidden = false;
    if (following) start = monday(date);
    paintWeek();
  }
  refresh();
  days.onclick = event => {
    const day = event.target.closest('[data-date]');
    if (day) select(day.dataset.date);
  };
  allDays.onclick = () => select('');
  byId('prev-week').onclick = () => moveWeek(-7);
  byId('next-week').onclick = () => moveWeek(7);
  byId('this-week').onclick = () => {
    refresh();
    start = monday(new Date(today));
    selected = today;
    paintWeek();
    onChange();
  };
  return {
    get selected() { return selected; },
    refresh() { refresh(); onChange(); },
    reset() { selected = ''; start = monday(new Date(today)); paintWeek(); },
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
