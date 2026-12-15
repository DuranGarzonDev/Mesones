export const agendaSlots = 6;
const localDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' });
const eventDate = new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export function applySchoolAgenda(values) {
  const today = localDay.format(new Date());
  const notice = document.querySelector('#aviso-urgente');
  const message = typeof values['notice.message'] === 'string' ? values['notice.message'].trim().slice(0, 400) : '';
  const until = values['notice.until'];
  notice.hidden = values['notice.enabled'] !== true || !message || (datePattern.test(until) && until < today);
  notice.querySelector('span').textContent = message;
  document.querySelectorAll('a[href="#aviso-urgente"]').forEach((link) => { link.hidden = notice.hidden; });

  const upcoming = [];
  for (let i = 0; i < agendaSlots; i++) {
    const prefix = `agenda.${i}.`;
    const date = values[prefix + 'date'];
    const title = values[prefix + 'title'];
    if (!datePattern.test(date) || date < today || !Number.isFinite(Date.parse(date)) || typeof title !== 'string' || !title.trim()) continue;
    upcoming.push({ date, title, details: values[prefix + 'details'] });
  }
  upcoming.sort((a, b) => a.date.localeCompare(b.date));
  const list = document.querySelector('.agenda-list');
  list.replaceChildren(...upcoming.map(({ date, title, details }) => {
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
  document.querySelector('.agenda-empty').hidden = upcoming.length > 0;
}
