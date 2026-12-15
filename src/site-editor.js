import './site-editor.css';
import { supabase } from './lib/supabase.js';
import { loadSiteContent, publishSiteContent, siteFields } from './site-content.js';
import { bindGalleryManager } from './site-editor-gallery.js';
import { bindPublishedManager } from './site-editor-news.js';
import { bindAppearanceEditor } from './site-editor-appearance.js';
import { agendaSlots } from './school-agenda.js';

const sectionTargets = {
  Portada: '#inicio', Noticias: '#noticias', Galería: '#galeria',
  'Nuestro colegio': '#institucion', 'Agenda escolar': '#agenda', 'Aviso urgente': '#aviso-urgente',
  'Rincón estudiantil': '#rincon-estudiantil', Servicios: '#servicios',
  'Contacto y pie': '.footer',
};

const sectionLabels = {
  'Nuestro colegio': 'Acerca de nosotros',
  Servicios: 'Información y servicios',
  Galería: 'El colegio en fotos',
};

export function openSiteEditor(editor, defaults, { onGallerySaved, onEditorial, onContentSaved, onNewsSaved }) {
  if (!editor?.profile.active || editor.profile.role !== 'admin') return;
  const dialog = document.createElement('dialog');
  dialog.className = 'site-editor';
  dialog.setAttribute('aria-label', 'Editor visual del sitio');
  dialog.innerHTML = `
    <header><div class="site-admin-brand"><span aria-hidden="true">✎</span><div><strong>Administración de Mesones</strong><small>Editor del sitio</small></div></div><button type="button" data-preview-toggle aria-pressed="false">Vista previa</button><button type="button" data-close-site>Volver al sitio</button></header>
    <div class="site-edit-split">
      <aside>
        <nav class="site-admin-nav" aria-label="Herramientas de administración">
          <button type="button" data-admin-tab="content" aria-pressed="true">Contenido</button>
          <button type="button" data-admin-tab="photos" aria-pressed="false">Fotos</button>
          <button type="button" data-admin-tab="news" aria-pressed="false">Noticias</button>
          <button type="button" data-admin-tab="people" aria-pressed="false">Invitaciones</button>
          <button type="button" data-admin-tab="appearance" aria-pressed="false">Colorimetría</button>
        </nav>
        <section class="site-admin-panel" data-admin-panel="content">
          <h2>Contenido del sitio</h2>
          <p>Edita textos, imágenes y la visibilidad de las secciones existentes. La estructura se gestiona en el código.</p>
          <label class="site-section-picker">Sección para editar<select disabled></select></label>
          <div class="site-edit-fields"></div>
        </section>
        <section class="site-admin-panel" data-admin-panel="appearance" hidden>
          <h2>Colorimetría</h2>
          <details class="site-editor-group" open><summary>Colores del sitio</summary><fieldset class="site-color-settings" disabled>
            <label for="site-color-area">Sección</label>
            <select id="site-color-area" data-color-area></select>
            <div class="site-color-fields"></div>
            <button class="site-color-link" type="button" data-reset-colors>Restablecer colores de esta sección</button>
          </fieldset></details>
          <details class="site-editor-group"><summary>Decoración por evento</summary><fieldset class="site-color-settings" disabled>
            <label for="site-event-theme">Evento</label>
            <select id="site-event-theme" data-event-theme></select>
            <button class="site-color-link" type="button" data-use-event-palette hidden>Aplicar paleta del evento</button>
            <div class="site-christmas-settings" hidden>
              <label>Saludo de la festividad<input type="text" data-christmas-title maxlength="90"></label>
              <label>Mensaje para las familias<textarea data-christmas-message maxlength="180" rows="3"></textarea></label>
              <label>Imagen completa del banner<input type="file" data-christmas-banner accept="image/jpeg,image/png,image/webp"></label>
              <button class="site-color-link" type="button" data-reset-christmas-banner>Usar imagen original</button>
            </div>
            <label class="site-event-sound" hidden><input type="checkbox" data-event-sound> Sonido breve de bienvenida</label>
            <div class="site-event-images"></div>
          </fieldset></details>
        </section>
        <section class="site-admin-panel" data-admin-panel="photos" hidden>
          <h2>Fotos de la galería</h2>
          <p>Selecciona una foto para editarla. Los cambios se guardan directamente en la galería.</p>
          <div class="site-admin-actions"><button type="button" class="button button-primary" data-new-photo><span aria-hidden="true">+</span> Subir fotos</button><button type="button" class="button button-outline" data-reload-photos>Recargar</button></div>
          <p class="site-gallery-status" role="status"></p>
          <div class="site-photo-list" role="group" aria-label="Fotos publicadas"></div>
          <button type="button" class="button button-outline" data-more-photos hidden>Ver más fotos</button>
          <form class="site-photo-form" hidden>
            <h3 tabindex="-1">Editar foto</h3><img alt="Vista previa de la foto" hidden>
            <label>Título o evento<input name="eventName" required minlength="2" maxlength="90"></label>
            <label>Fecha<input type="date" name="eventDate"></label>
            <label>Descripción<textarea name="caption" maxlength="180"></textarea></label>
            <label>Archivo de imagen<input name="files" type="file" accept="image/jpeg,image/png,image/webp"></label>
            <label class="site-photo-consent"><input type="checkbox" name="consent"> El colegio tiene autorización para publicar estas imágenes.</label>
            <div class="site-admin-actions"><button class="button button-primary" type="submit">Guardar fotos</button><button class="button site-delete" type="button" data-delete-photo hidden><span aria-hidden="true">−</span> Eliminar foto</button></div>
          </form>
        </section>
        <section class="site-admin-panel" data-admin-panel="news" hidden>
          <h2>Noticias publicadas</h2><p>Selecciona una noticia para corregirla. Sus cambios se guardan directamente.</p>
          <button type="button" class="button button-outline" data-reload-published>Recargar noticias</button>
          <p class="site-published-status" role="status"></p>
          <div class="site-photo-list site-published-list" role="group" aria-label="Noticias publicadas"></div>
          <button type="button" class="button button-outline" data-more-published hidden>Ver más noticias</button>
          <form class="site-photo-form site-published-form" hidden>
            <h3>Editar noticia</h3><img alt="Vista previa de la portada" hidden>
            <label>Título<input name="title" required minlength="8" maxlength="120"></label>
            <label>Resumen<textarea name="excerpt" required minlength="20" maxlength="240"></textarea></label>
            <label>Contenido<textarea name="content" required minlength="30" maxlength="30000" rows="8"></textarea></label>
            <label>Categoría<select name="category" required></select></label>
            <label>Reemplazar portada<input name="cover" type="file" accept="image/jpeg,image/png,image/webp"></label>
            <label class="site-photo-consent"><input type="checkbox" name="consent"> Tengo autorización para publicar la imagen nueva.</label>
            <div class="site-admin-actions"><button class="button button-primary" type="submit">Guardar noticia</button><button class="button site-delete" type="button" data-delete-news><span aria-hidden="true">−</span> Eliminar noticia</button></div>
          </form>
          <h3>Propuestas y borradores</h3>
          <div class="site-admin-actions"><button type="button" class="button button-primary" data-open-editorial="review">Revisar propuestas</button><button type="button" class="button button-outline" data-open-editorial="manage">Mis propuestas</button></div>
        </section>
        <section class="site-admin-panel" data-admin-panel="people" hidden>
          <h2>Invitaciones</h2><p>La persona invitada puede proponer noticias para revisión.</p>
          <form class="site-invite"><label>Nombre<input name="name" required minlength="2" maxlength="80"></label><label>Correo<input type="email" name="email" required maxlength="254"></label><button class="button button-primary">Enviar invitación</button><p role="status"></p></form>
        </section>
        <div class="site-publish-bar">
          <p class="site-edit-message" role="status">Cargando configuración…</p>
          <button type="button" class="button button-primary" data-publish-site disabled>Publicar cambios</button>
        </div>
      </aside>
      <section class="site-preview-pane" aria-label="Previsualización">
        <div class="site-preview-bar"><strong>Vista previa del sitio</strong><span>Mesones · Web pública</span></div>
        <iframe title="Vista previa en vivo de Mesones" src="${window.location.pathname}?vista-edicion=1"></iframe>
      </section>
    </div>`;
  document.body.append(dialog);
  dialog.showModal();
  const iframe = dialog.querySelector('iframe');
  const fieldsHost = dialog.querySelector('.site-edit-fields');
  const picker = dialog.querySelector('.site-section-picker select');
  const publish = dialog.querySelector('[data-publish-site]');
  const message = dialog.querySelector('.site-edit-message');
  const appearance = dialog.querySelector('[data-admin-panel="appearance"]');
  const settings = appearance.querySelectorAll('fieldset');
  const files = new Map();
  const urls = new Map();
  let saved;
  let draft = {};
  let dirty = false;
  let busy = false;
  let galleryLoaded = false;
  let galleryChanged = false;
  let newsLoaded = false;
  let editorialView;
  const send = (section, topic, refreshPhotos = false, refreshNews = false) => iframe.contentWindow?.postMessage({
    type: 'mesones:preview', values: { ...draft, ...Object.fromEntries(urls) }, section, topic, refreshPhotos, refreshNews,
  }, location.origin);
  const onReady = (event) => {
    if (event.origin === location.origin && event.source === iframe.contentWindow && event.data?.type === 'mesones:preview-ready') send();
  };
  window.addEventListener('message', onReady);
  iframe.addEventListener('load', () => send());

  function markDirty(topic) {
    dirty = true;
    publish.disabled = busy;
    message.textContent = 'Cambios pendientes de publicar.';
    send(undefined, topic);
  }

  function changeImage(key, input, formats = ['image/jpeg', 'image/png', 'image/webp']) {
    const file = input?.files[0];
    if (input && (!file || !formats.includes(file.type) || file.size > 8388608)) {
      message.textContent = `Elige una imagen ${formats.includes('image/jpeg') ? 'JPG, PNG o WebP' : 'PNG o WebP'} de hasta 8 MB.`;
      input.value = '';
      return false;
    }
    if (urls.has(key)) URL.revokeObjectURL(urls.get(key));
    if (file) {
      files.set(key, file);
      urls.set(key, URL.createObjectURL(file));
    } else {
      files.delete(key);
      urls.delete(key);
      delete draft[key];
    }
    markDirty();
    return true;
  }

  const renderAppearance = bindAppearanceEditor(appearance, () => draft, (key) => urls.get(key), (changes) => {
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined) delete draft[key];
      else draft[key] = value;
    }
    markDirty();
  }, changeImage, send);

  const gallery = bindGalleryManager(dialog.querySelector('[data-admin-panel="photos"]'), editor, () => {
    galleryChanged = true;
    send('#galeria', undefined, true);
    onGallerySaved();
  });
  const news = bindPublishedManager(dialog.querySelector('[data-admin-panel="news"]'), editor, () => {
    send('#noticias', undefined, false, true);
    onNewsSaved();
  });
  function attemptClose(event) {
    event?.preventDefault();
    if (busy || gallery.isBusy() || news.isBusy() || dialog.querySelector('.site-invite button').disabled) return false;
    if ((dirty || gallery.hasPending() || news.hasPending()) && !window.confirm('¿Salir y descartar los cambios sin guardar?')) return false;
    dialog.close();
    return true;
  }
  dialog.addEventListener('cancel', attemptClose);
  dialog.querySelector('[data-close-site]').addEventListener('click', () => attemptClose());
  dialog.addEventListener('close', () => {
    window.removeEventListener('message', onReady);
    gallery.dispose();
    news.dispose();
    for (const url of urls.values()) URL.revokeObjectURL(url);
    dialog.remove();
    if (editorialView) onEditorial(editorialView);
  }, { once: true });
  const toggle = dialog.querySelector('[data-preview-toggle]');
  toggle.addEventListener('click', () => {
    const show = dialog.classList.toggle('show-preview');
    toggle.setAttribute('aria-pressed', String(show));
    toggle.textContent = show ? 'Editar' : 'Vista previa';
  });
  for (const button of dialog.querySelectorAll('[data-admin-tab]')) {
    button.addEventListener('click', () => {
      const tab = button.dataset.adminTab;
      for (const item of dialog.querySelectorAll('[data-admin-tab]')) item.setAttribute('aria-pressed', String(item === button));
      for (const panel of dialog.querySelectorAll('[data-admin-panel]')) panel.hidden = panel.dataset.adminPanel !== tab;
      publish.parentElement.hidden = !['content', 'appearance'].includes(tab);
      if (tab === 'photos') {
        send('#galeria', undefined, galleryChanged);
        if (!galleryLoaded) { galleryLoaded = true; void gallery.load(); }
      }
      if (tab === 'news') {
        send('#noticias');
        if (!newsLoaded) { newsLoaded = true; void news.load(); }
      }
    });
  }
  for (const button of dialog.querySelectorAll('[data-open-editorial]')) {
    button.addEventListener('click', () => {
      if (attemptClose()) editorialView = button.dataset.openEditorial;
    });
  }

  function buildFields() {
    const groups = new Map();
    const subgroups = new Map();
    const activities = [];
    const selectGroup = (group) => {
      for (const [name, section] of groups) section.hidden = name !== group;
      send(sectionTargets[group]);
    };
    function subgroup(section, title) {
      const key = section.dataset.group + ':' + title;
      if (!subgroups.has(key)) {
        const details = document.createElement('details');
        details.className = 'site-editor-group';
        const summary = document.createElement('summary');
        summary.textContent = title;
        const body = document.createElement('div');
        body.className = 'site-editor-group-body';
        details.append(summary, body);
        section.append(details);
        subgroups.set(key, body);
      }
      return subgroups.get(key);
    }
    for (const field of siteFields) {
      if (!groups.has(field.group)) {
        const section = document.createElement('div');
        section.dataset.group = field.group;
        fieldsHost.append(section);
        groups.set(field.group, section);
        picker.add(new Option(sectionLabels[field.group] || field.group, field.group));
      }
      const label = document.createElement('label');
      label.textContent = field.label;
      const value = draft[field.key] ?? defaults[field.key] ?? '';
      const input = document.createElement(field.kind === 'plain' || String(value).length > 65 ? 'textarea' : 'input');
      if (['visibility', 'flag'].includes(field.kind)) { input.type = 'checkbox'; input.checked = value === true; label.className = 'site-field-toggle'; }
      else if (field.kind === 'image') { input.type = 'file'; input.accept = 'image/jpeg,image/png,image/webp'; }
      else {
        if (['email','tel','date'].includes(field.kind)) input.type = field.kind;
        if (field.kind === 'link') input.type = 'url';
        input.value = value;
        input.maxLength = 1000;
      }
      input.addEventListener(field.kind === 'image' ? 'change' : 'input', () => {
        if (field.kind === 'image') {
          changeImage(field.key, input);
        } else {
          if (field.kind === 'link') {
            let valid = !input.value;
            try {
              const url = new URL(input.value);
              valid = url.protocol === 'https:' && !url.username && !url.password;
            } catch { /* Empty is permitted. */ }
            input.setCustomValidity(valid ? '' : 'Usa un enlace HTTPS válido.');
          }
          draft[field.key] = input.type === 'checkbox' ? input.checked : input.value;
          markDirty(field.key.startsWith('topic.') ? Number(field.key.split('.')[1]) : undefined);
        }
      });
      label.append(input);
      const activityIndex = /^agenda\.(\d)\./.exec(field.key)?.[1];
      if (activityIndex !== undefined) {
        const index = Number(activityIndex);
        if (!activities[index]) {
          const box = subgroup(groups.get(field.group), `Actividad ${index + 1}`);
          box.parentElement.classList.add('site-agenda-event');
          activities[index] = box;
        }
        activities[index].append(label);
      } else {
        const section = groups.get(field.group);
        const service = /^service\.(\d)\./.exec(field.key);
        const topic = /^topic\.(\d)\./.exec(field.key);
        const [family, fieldName] = field.key.split('.');
        const title = service ? ['Matrículas', 'Certificados', 'PQRS', 'Calendario escolar'][Number(service[1])]
          : topic ? `Tema ${Number(topic[1]) + 1}`
            : family === 'hero' && ['link', 'linkDescription'].includes(fieldName) ? 'Accesos de portada'
              : ({ filter: 'Filtros', footer: 'Pie de página', platform: 'WebColegios', nav: 'Enlaces de navegación' })[family];
        (title ? subgroup(section, title) : section).append(label);
      }
    }
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'button button-outline site-add-activity';
    add.innerHTML = '<span aria-hidden="true">+</span> Agregar actividad';
    groups.get('Agenda escolar').append(add);
    for (const [index, box] of activities.entries()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'site-color-link';
      button.innerHTML = '<span aria-hidden="true">−</span> Quitar actividad';
      button.addEventListener('click', () => {
        for (const field of ['title', 'date', 'details']) delete draft[`agenda.${index}.${field}`];
        for (const input of box.querySelectorAll('input, textarea')) input.value = '';
        box.parentElement.hidden = true;
        syncAgenda();
        if (!add.hidden) add.focus();
        markDirty();
      });
      box.append(button);
      box.parentElement.hidden = !['title', 'date', 'details'].some((field) => draft[`agenda.${index}.${field}`]);
    }
    function syncAgenda() {
      add.hidden = activities.filter((box) => !box.parentElement.hidden).length >= agendaSlots;
    }
    add.addEventListener('click', () => {
      const next = activities.find((box) => box.parentElement.hidden);
      if (!next) return;
      for (const box of activities) box.parentElement.open = box === next;
      next.parentElement.hidden = false;
      next.querySelector('input, textarea').focus();
      syncAgenda();
    });
    syncAgenda();
    picker.disabled = false;
    picker.value = 'Portada';
    picker.onchange = () => selectGroup(picker.value);
    selectGroup(picker.value);
  }

  loadSiteContent().then((data) => {
    if (!dialog.open) return;
    if (!data) throw new Error();
    saved = data;
    draft = { ...data.content };
    buildFields();
    renderAppearance();
    for (const fieldset of settings) fieldset.disabled = false;
    message.textContent = 'Los cambios se ven aquí antes de publicarlos.';
    send();
  }).catch(() => { message.textContent = 'No se pudo cargar el contenido. Cierra el editor y vuelve a intentar.'; });

  publish.addEventListener('click', async () => {
    if (busy || !saved || !dirty) return;
    const invalid = fieldsHost.querySelector(':invalid');
    if (invalid) {
      dialog.querySelector('[data-admin-tab="content"]').click();
      picker.value = invalid.closest('[data-group]').dataset.group;
      picker.onchange();
      const details = invalid.closest('details');
      if (details) details.open = true;
      invalid.reportValidity();
      return;
    }
    busy = true;
    publish.disabled = true;
    fieldsHost.inert = true;
    appearance.inert = true;
    message.textContent = 'Publicando…';
    try {
      saved = await publishSiteContent(draft, saved.updated_at, files, editor);
      draft = { ...saved.content };
      dirty = false;
      files.clear();
      for (const url of urls.values()) URL.revokeObjectURL(url);
      urls.clear();
      renderAppearance();
      onContentSaved(saved.content);
      send();
      message.textContent = 'Cambios publicados.';
    } catch {
      message.textContent = 'No se pudo publicar. Comprueba tu conexión o vuelve a abrir el editor si hubo otra publicación.';
    } finally {
      busy = false;
      fieldsHost.inert = false;
      appearance.inert = false;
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
