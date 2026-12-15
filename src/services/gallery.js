import { supabase } from '../lib/supabase.js';
import { optimizeImage } from './news.js';
import { archivePhotos } from '../launch-edition.js';

const bucket = 'event-photos';
const pageSize = 18;

export async function listEventPhotos(offset = 0) {
  if (!supabase) return { photos: archivePhotos, more: false };
  const { data, error } = await supabase.from('event_photos')
    .select('id,event_name,event_date,caption,object_path,updated_at')
    .order('event_date', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(offset, offset + pageSize);
  if (error) throw error;
  const photos = data.slice(0, pageSize).map((photo) => {
    const archive = archivePhotos.find(({ id }) => photo.object_path === `archive/${id}`);
    return {
      ...photo,
      label: archive?.label,
      creditUrl: archive?.creditUrl,
      url: archive?.url ?? supabase.storage.from(bucket).getPublicUrl(photo.object_path).data.publicUrl,
    };
  });
  return { photos, more: data.length > pageSize };
}

export async function editGalleryPhoto(photo, { eventName, eventDate, caption, file }, editor) {
  if (!supabase || !editor?.profile.active || editor.profile.role !== 'admin') throw new Error('Se requiere una cuenta administradora.');
  const storage = supabase.storage.from(bucket);
  const changes = { event_name: eventName, event_date: eventDate || null, caption };
  let newPath;
  if (file) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Selecciona una imagen JPG, PNG o WebP.');
    const image = await optimizeImage(file);
    newPath = `${editor.user.id}/${crypto.randomUUID()}.webp`;
    const { error } = await storage.upload(newPath, image, { contentType: 'image/webp' });
    if (error) throw error;
    changes.object_path = newPath;
  }
  const { error } = await supabase.from('event_photos').update(changes)
    .eq('id', photo.id).eq('updated_at', photo.updated_at).select('id').single();
  if (error) {
    if (newPath) await storage.remove([newPath]);
    throw error;
  }
  if (newPath && !photo.object_path.startsWith('archive/')) await storage.remove([photo.object_path]);
}

export async function deleteGalleryPhoto(photo) {
  const { error } = await supabase.from('event_photos').delete()
    .eq('id', photo.id).eq('updated_at', photo.updated_at).select('id').single();
  if (error) throw error;
  if (!photo.object_path.startsWith('archive/')) {
    const cleanup = await supabase.storage.from(bucket).remove([photo.object_path]);
    return !cleanup.error;
  }
  return true;
}

export async function uploadEventPhotos({ files, eventName, eventDate, caption }, editor) {
  if (!supabase || !editor?.profile.active) throw new Error('Inicia sesión como editor.');
  if (!files.length || files.length > 6) throw new Error('Selecciona de 1 a 6 fotos.');
  if (files.some((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) {
    throw new Error('Selecciona fotografías JPG, PNG o WebP.');
  }

  const storage = supabase.storage.from(bucket);
  const uploaded = [];
  try {
    for (const file of files) {
      const image = await optimizeImage(file);
      const path = `${editor.user.id}/${crypto.randomUUID()}.webp`;
      const { error } = await storage.upload(path, image, { contentType: 'image/webp' });
      if (error) throw error;
      uploaded.push(path);
    }
    const rows = uploaded.map((path) => ({
      event_name: eventName,
      event_date: eventDate,
      caption,
      object_path: path,
    }));
    const { error } = await supabase.from('event_photos').insert(rows);
    if (error) throw error;
  } catch (error) {
    if (uploaded.length) await storage.remove(uploaded);
    throw error;
  }
}
