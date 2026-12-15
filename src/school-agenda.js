export const agendaSlots = 6;
const localDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' });
const eventDate = new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const monthLabel = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric', timeZone: 'UTC' });
let upcoming = [];
let displayedMonth;
let selectedDate;

function renderCalendar() {
  const calendar = document.querySelector('.agenda-calendar');
  const month = new Date(displayedMonth + '-01T12:00Z');
  const leading = (month.getUTCDay() + 6) % 7;
  const total = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
  const eventDays = new Set(upcoming.map(({ date }) => date));
  calendar.querySelector('h3').textContent = monthLabel.format(month);
  const days = calendar.querySelector('.agenda-days');
  const cells = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((label) => {
    const cell = document.createElement('span');
    cell.className = 'agenda-weekday';
    cell.textContent = label;
    return cell;
  });
  for (let i = 0; i < leading; i++) cells.push(document.createElement('span'));
  for (let day = 1; day <= total; day++) {
    const date = `${displayedMonth}-${String(day).padStart(2, '0')}`;
    const event = eventDays.has(date);
    const cell = document.createElement(event ? 'button' : 'span');
    cell.textContent = day;
    if (event) {
      cell.type = 'button';
      cell.setAttribute('aria-label', `Ver actividades del ${eventDate.format(new Date(date))}`);
      cell.setAttribute('aria-pressed', String(date === selectedDate));
      cell.addEventListener('click', () => {
        selectedDate = selectedDate === date ? undefined : date;
        for (const button of days.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button === cell && Boolean(selectedDate)));
        renderAgendaList();
      });
    }
    cells.push(cell);
  }
  days.replaceChildren(...cells);
}

export function applySchoolAgenda(values) {
  const today = localDay.format(new Date());
  const notice = document.querySelector('#aviso-urgente');
  const message = typeof values['notice.message'] === 'string' ? values['notice.message'].trim().slice(0, 400) : '';
  const until = values['notice.until'];
  notice.hidden = values['notice.enabled'] !== true || !message || (datePattern.test(until) && until < today);
  notice.querySelector('span').textContent = message;
  document.querySelectorAll('a[href="#aviso-urgente"]').forEach((link) => { link.hidden = notice.hidden; });

  const wasEmpty = upcoming.length === 0;
  upcoming = [];
  for (let i = 0; i < agendaSlots; i++) {
    const prefix = `agenda.${i}.`;
    const date = values[prefix + 'date'];
    const title = values[prefix + 'title'];
    if (!datePattern.test(date) || date < today || !Number.isFinite(Date.parse(date)) || typeof title !== 'string' || !title.trim()) continue;
    upcoming.push({ date, title, details: values[prefix + 'details'] });
  }
  upcoming.sort((a, b) => a.date.localeCompare(b.date));
  if (!displayedMonth || (wasEmpty && upcoming.length)) displayedMonth = (upcoming[0]?.date ?? today).slice(0, 7);
  if (!upcoming.some(({ date }) => date === selectedDate)) selectedDate = undefined;
  const calendar = document.querySelector('.agenda-calendar');
  for (const button of calendar.querySelectorAll('[data-agenda-month]')) {
    button.onclick = () => {
      const month = new Date(displayedMonth + '-01T12:00Z');
      month.setUTCMonth(month.getUTCMonth() + Number(button.dataset.agendaMonth));
      displayedMonth = month.toISOString().slice(0, 7);
      renderCalendar();
    };
  }
  document.querySelector('[data-agenda-all]').onclick = () => {
    selectedDate = undefined;
    renderCalendar();
    renderAgendaList();
    document.querySelector('.agenda-results').focus();
  };
  renderCalendar();
  renderAgendaList();
}

function renderAgendaList() {
  const shown = selectedDate ? upcoming.filter(({ date }) => date === selectedDate) : upcoming;
  document.querySelector('[data-agenda-all]').hidden = !selectedDate;
  const list = document.querySelector('.agenda-list');
  list.replaceChildren(...shown.map(({ date, title, details }) => {
    const item = document.createElement('li');
    const time = document.createElement('time');
    time.dateTime = date;
    time.textContent = eventDate.format(new Date(date));
    const heading = document.createElement('h3');
    heading.textContent = title.slice(0, 120);
    item.append(time, heading);
    if (typeof details === 'string' && details.trim()) {
      const description = document.createElement('p');
      description.textContent = details.slice(0, 300);
      item.append(description);
    }
    return item;
  }));
  document.querySelector('.agenda-empty').hidden = shown.length > 0;
}
