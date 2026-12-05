import { supabase } from '../lib/supabase.js';
import { optimizeImage } from './news.js';

const bucket = 'event-photos';
const pageSize = 18;

export async function listEventPhotos(offset = 0) {
  if (!supabase) return { photos: [], more: false };
  const { data, error } = await supabase.from('event_photos')
    .select('id,event_name,event_date,caption,object_path')
    .order('event_date', { ascending: false })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(offset, offset + pageSize);
  if (error) throw error;
  const photos = data.slice(0, pageSize).map((photo) => ({
    ...photo,
    url: supabase.storage.from(bucket).getPublicUrl(photo.object_path).data.publicUrl,
  }));
  return { photos, more: data.length > pageSize };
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
