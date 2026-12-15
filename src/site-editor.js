import './site-editor.css';
import { supabase } from './lib/supabase.js';
import { loadSiteContent, publishSiteContent, siteFields } from './site-content.js';

const sectionTargets = {
  Portada: '#inicio', Noticias: '#noticias', Galería: '#galeria',
  'Nuestro colegio': '#institucion', Convivencia: '#convivencia', Servicios: '#servicios',
  'Contacto y pie': '.footer',
};

export function openSiteEditor(editor, defaults) {
  if (!editor?.profile.active || editor.profile.role !== 'admin') return;
  const dialog = document.createElement('dialog');
  dialog.className = 'site-editor';
  dialog.setAttribute('aria-label', 'Editor visual del sitio');
  dialog.innerHTML = `
    <header><strong>Editor visual</strong><button type="button" data-preview-toggle aria-pressed="false">Vista previa</button><button type="button" data-close-site>Cerrar</button></header>
    <div class="site-edit-split">
      <aside><div class="site-edit-fields"></div>
        <p class="site-edit-message" role="status">Cargando configuración…</p>
        <button type="button" class="button button-primary" data-publish-site disabled>Publicar cambios</button>
        <form class="site-invite"><h3>Invitar a un proponente</h3><label>Nombre<input name="name" required minlength="2" maxlength="80"></label><label>Correo<input type="email" name="email" required maxlength="254"></label><button class="button button-outline">Enviar invitación</button><p role="status"></p></form>
      </aside>
      <iframe title="Vista previa en vivo de Mesones" src="${window.location.pathname}?vista-edicion=1"></iframe>
    </div>`;
  document.body.append(dialog);
  dialog.showModal();
  const iframe = dialog.querySelector('iframe');
  const fieldsHost = dialog.querySelector('.site-edit-fields');
  const publish = dialog.querySelector('[data-publish-site]');
  const message = dialog.querySelector('.site-edit-message');
  const files = new Map();
  const urls = new Map();
  let saved;
  let draft = {};
  let dirty = false;
  let busy = false;
  const send = (section, topic) => iframe.contentWindow?.postMessage({
    type: 'mesones:preview', values: { ...draft, ...Object.fromEntries(urls) }, section, topic,
  }, location.origin);
  const onReady = (event) => {
    if (event.origin === location.origin && event.source === iframe.contentWindow && event.data?.type === 'mesones:preview-ready') send();
  };
  window.addEventListener('message', onReady);
  iframe.addEventListener('load', () => send());

  function attemptClose(event) {
    event?.preventDefault();
    if (busy || (dirty && !window.confirm('¿Salir y descartar los cambios sin publicar?'))) return;
    dialog.close();
  }
  dialog.addEventListener('cancel', attemptClose);
  dialog.querySelector('[data-close-site]').addEventListener('click', () => attemptClose());
  dialog.addEventListener('close', () => {
    window.removeEventListener('message', onReady);
    for (const url of urls.values()) URL.revokeObjectURL(url);
    dialog.remove();
    if (saved?.published) location.reload();
  }, { once: true });
  const toggle = dialog.querySelector('[data-preview-toggle]');
  toggle.addEventListener('click', () => {
    const show = dialog.classList.toggle('show-preview');
    toggle.setAttribute('aria-pressed', String(show));
    toggle.textContent = show ? 'Editar' : 'Vista previa';
  });

  function buildFields() {
    const groups = new Map();
    for (const field of siteFields) {
      if (!groups.has(field.group)) {
        const details = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = field.group;
        details.append(summary);
        details.addEventListener('toggle', () => { if (details.open) send(sectionTargets[field.group]); });
        fieldsHost.append(details);
        groups.set(field.group, details);
      }
      const label = document.createElement('label');
      label.textContent = field.label;
      const value = draft[field.key] ?? defaults[field.key] ?? '';
      const input = document.createElement(field.kind === 'plain' || String(value).length > 65 ? 'textarea' : 'input');
      if (field.kind === 'visibility') { input.type = 'checkbox'; input.checked = value !== false; }
      else if (field.kind === 'image') { input.type = 'file'; input.accept = 'image/jpeg,image/png,image/webp'; }
      else {
        if (['email','tel'].includes(field.kind)) input.type = field.kind;
        if (field.kind === 'link') input.type = 'url';
        input.value = value;
        input.maxLength = 1000;
      }
      input.addEventListener(field.kind === 'image' ? 'change' : 'input', () => {
        if (field.kind === 'image') {
          const file = input.files[0];
          if (!file || !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 8388608) {
            message.textContent = 'Elige una imagen JPG, PNG o WebP de hasta 8 MB.';
            input.value = '';
            return;
          }
          if (urls.has(field.key)) URL.revokeObjectURL(urls.get(field.key));
          files.set(field.key, file);
          urls.set(field.key, URL.createObjectURL(file));
        } else {
          if (field.kind === 'link') {
            let valid = !input.value;
            try {
              const url = new URL(input.value);
              valid = url.protocol === 'https:' && !url.username && !url.password;
            } catch { /* Empty is permitted. */ }
            input.setCustomValidity(valid ? '' : 'Usa un enlace HTTPS válido.');
          }
          draft[field.key] = field.kind === 'visibility' ? input.checked : input.value;
        }
        dirty = true;
        publish.disabled = busy;
        message.textContent = 'Cambios pendientes de publicar.';
        send(undefined, field.key.startsWith('topic.') ? Number(field.key.split('.')[1]) : undefined);
      });
      label.append(input);
      groups.get(field.group).append(label);
    }
    groups.get('Portada').open = true;
  }

  loadSiteContent().then((data) => {
    if (!dialog.open) return;
    if (!data) throw new Error();
    saved = data;
    draft = { ...data.content };
    buildFields();
    message.textContent = 'Los cambios se ven aquí antes de publicarlos.';
    send();
  }).catch(() => { message.textContent = 'No se pudo cargar el contenido. Cierra el editor y vuelve a intentar.'; });

  publish.addEventListener('click', async () => {
    if (busy || !saved || !dirty) return;
    const invalid = fieldsHost.querySelector(':invalid');
    if (invalid) {
      invalid.closest('details').open = true;
      invalid.reportValidity();
      return;
    }
    busy = true;
    publish.disabled = true;
    fieldsHost.inert = true;
    message.textContent = 'Publicando…';
    try {
      saved = { ...await publishSiteContent(draft, saved.updated_at, files, editor), published: true };
      draft = { ...saved.content };
      dirty = false;
      files.clear();
      for (const url of urls.values()) URL.revokeObjectURL(url);
      urls.clear();
      send();
      message.textContent = 'Cambios publicados.';
    } catch {
      message.textContent = 'No se pudo publicar. Comprueba tu conexión o vuelve a abrir el editor si hubo otra publicación.';
    } finally {
      busy = false;
      fieldsHost.inert = false;
      publish.disabled = !dirty;
    }
  });
  dialog.querySelector('.site-invite').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button');
    const output = form.querySelector('[role="status"]');
    const body = Object.fromEntries(new FormData(form));
    button.disabled = true;
    output.textContent = 'Enviando…';
    try {
      const { data, error } = await supabase.functions.invoke('invite-proposer', { body });
      if (error) {
        const detail = await error.context?.json().catch(() => null);
        throw new Error(detail?.message ?? 'No se pudo enviar la invitación.');
      }
      output.textContent = data.message;
      form.reset();
    } catch (error) {
      output.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
}
