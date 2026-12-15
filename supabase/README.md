# Configuración de Supabase

## Preparación inicial

1. Crea un proyecto dedicado a Mesones y aplica, en orden, los archivos de `migrations/`. Si el proyecto anterior aún existe, inspecciona primero los objetos y el historial de migraciones antes de aplicar cambios.
2. En **Authentication → URL Configuration**, define como **Site URL** la URL pública del portal y agrégala también a **Redirect URLs**.
3. Copia la URL y la **Publishable key** del proyecto a un archivo `.env` basado en `.env.example`.
4. En producción, configura esas mismas variables como secretos o variables del despliegue.

La Publishable key es apta para frontend; las políticas RLS son la barrera de autorización. Nunca uses una `secret key` ni `service_role` en este proyecto.

## Reconstrucción y verificación

- Las migraciones reconstruyen tablas, índices, permisos, políticas y la configuración del bucket. Las noticias y cuentas anteriores requieren una copia de la base. Los archivos de Storage requieren su propia copia.
- En un proyecto nuevo, desactiva el registro público en Authentication y envía invitaciones a las cuentas editoriales autorizadas. Configura la URL de producción antes de enviar las invitaciones.
- Verifica con una sesión anónima que solo se ven noticias publicadas. Con dos editores autorizados, verifica que cada uno solo ve y modifica sus propios borradores, y que ambos pueden leer noticias publicadas.
- Las imágenes de portada se alojan en un bucket público. Usa únicamente imágenes aptas para difusión, incluso si la noticia todavía está en borrador.
- Sustituye la URL y la clave publicable también en GitHub Actions, vuelve a desplegar y verifica lectura pública, inicio de sesión, guardado de borrador y publicación.

## Galería escolar

La galería usa `event_photos` y un bucket separado para las imágenes. Los visitantes pueden ver las fotos publicadas y solo los editores activos pueden cargarlas. En el portal, abre el menú del perfil y selecciona **Subir fotos**. Cada lote puede contener hasta seis fotos y comparte el nombre, la fecha y la descripción del evento.

Publica únicamente imágenes que el colegio tenga autorización para difundir. Si necesitas retirar una foto, elimina su registro y su archivo desde el panel de Supabase.

El administrador puede abrir una foto y usar **Editar foto** para corregir el título, la fecha o la descripción, o reemplazar la imagen. La foto original de portada es un recurso independiente de la galería.

## Publicaciones programadas

Las noticias programadas guardan la fecha de salida en `published_at`. La política pública permite leerlas cuando `published_at <= now()`, sin un trabajo Cron. El panel recibe la fecha y hora de Colombia (UTC−05:00) y la guarda como un instante UTC. En una pestaña ya abierta, recarga la página para actualizar el listado.

## Autorizar otro editor

En producción, una cuenta `admin` puede enviar invitaciones desde **Editar sitio → Invitar a un proponente**. La función `invite-proposer` comprueba la sesión y el perfil activo en Supabase y asigna siempre `editor`. Para una reconstrucción del proyecto, despliega también la función incluida en `functions/invite-proposer`. La alternativa manual sigue disponible a continuación.

El lápiz **Editar sitio** abre el panel de administración. En **Contenido**, el título, el escudo, la portada y los bloques institucionales se guardan en `site_content` al pulsar **Publicar cambios**. Las imágenes del sitio son públicas y se almacenan en `site-images`. En **Fotos**, el administrador puede cargar, editar y reemplazar fotografías con guardado directo. **Noticias** abre el flujo de revisión o los borradores. **Invitaciones** envía accesos de proponente.

1. Abre **Authentication → Users → Add user → Send invitation** e introduce el correo de la persona.
2. La persona debe abrir el mensaje de Supabase y establecer su contraseña.
3. Después de enviar la invitación, abre **SQL Editor** y ejecuta:

```sql
insert into public.editor_profiles (id, display_name, role, active)
select id, 'Nombre del editor', 'editor', true
from auth.users
where lower(email) = lower('persona@ejemplo.com')
on conflict (id) do update set
  display_name = excluded.display_name,
  role = excluded.role,
  active = excluded.active,
  updated_at = now();
```

Usa `editor` para un **proponente** o `admin` para un **aprobador**. Mantén personas distintas para redactar y aprobar. Los visitantes no requieren una cuenta.

- El proponente guarda un borrador o envía la noticia a revisión. En **Mis propuestas** puede ver el estado y corregir una propuesta rechazada.
- El aprobador abre **Revisar propuestas**, lee el contenido y aprueba o rechaza. Al rechazar debe indicar el motivo. No puede aprobar sus propias propuestas.
- Las noticias aprobadas aparecen en el sitio desde la fecha de salida. Las portadas nuevas usan el bucket privado `article-covers` y siguen los permisos de lectura de la noticia.

Para suspender el acceso sin eliminar el historial del usuario:

```sql
update public.editor_profiles
set active = false, updated_at = now()
where id = (
  select id from auth.users
  where lower(email) = lower('persona@ejemplo.com')
);
```
