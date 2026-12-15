import { fallbackNews } from '../config.js';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

const covers = 'article-covers';
const editorialFields = 'id,title,excerpt,content,category,status,published_at,image_url,image_path,updated_at,review_note,author_name,author_id';

async function withCovers(articles) {
  return Promise.all(articles.map(async (article) => {
    if (article.image_url || !article.image_path) return article;
    const { data } = await supabase.storage.from(covers).createSignedUrl(article.image_path, 3600);
    return { ...article, image_url: data?.signedUrl ?? null };
  }));
}

export async function listPublishedNews() {
  if (!isSupabaseConfigured) return fallbackNews;

  const { data, error } = await supabase
    .from('articles')
    .select('id,title,excerpt,content,category,author_name,published_at,image_url,image_path,featured')
    .eq('status', 'published')
    .lte('published_at', new Date().toISOString())
    .order('featured', { ascending: false })
    .order('published_at', { ascending: false });

  if (error) throw error;
  return withCovers(data);
}

export async function listOwnArticles(editor) {
  if (!supabase || !editor) throw new Error('Debes iniciar sesión como editor.');
  const { data, error } = await supabase
    .from('articles')
    .select(editorialFields)
    .eq('author_id', editor.user.id)
    .neq('status', 'archived')
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return withCovers(data);
}

export async function listReviewQueue() {
  const { data, error } = await supabase.from('articles')
    .select(editorialFields).eq('status', 'pending')
    .order('updated_at', { ascending: true });
  if (error) throw error;
  return withCovers(data);
}

export async function listPublishedForAdmin(offset = 0) {
  const size = 12;
  const { data, error } = await supabase.from('articles').select(editorialFields)
    .eq('status', 'published').order('published_at', { ascending: false })
    .order('id').range(offset, offset + size);
  if (error) throw error;
  return { articles: await withCovers(data.slice(0, size)), more: data.length > size };
}

export async function editPublishedArticle(article, changes, file, editor) {
  if (!editor?.profile.active || editor.profile.role !== 'admin') throw new Error('Se requiere una cuenta administradora.');
  const storage = supabase.storage.from(covers);
  let path;
  if (file) {
    const image = await optimizeImage(file);
    path = `${editor.user.id}/${crypto.randomUUID()}.webp`;
    const { error } = await storage.upload(path, image, { contentType: 'image/webp' });
    if (error) throw error;
  }
  const { error } = await supabase.from('articles').update({
    title: changes.title, excerpt: changes.excerpt, content: changes.content, category: changes.category,
    ...(path ? { image_path: path, image_url: null } : {}),
  }).eq('id', article.id).eq('status', 'published').eq('updated_at', article.updated_at).select('id').single();
  if (error) {
    if (path) await storage.remove([path]);
    throw error;
  }
  if (path && article.image_path?.startsWith(editor.user.id + '/')) await storage.remove([article.image_path]);
}

export async function decideArticle(id, approved, note, publishAt) {
  const { error } = await supabase.from('articles').update({
    status: approved ? 'published' : 'rejected',
    review_note: note,
    published_at: publishAt,
  }).eq('id', id).eq('status', 'pending').select('id').single();
  if (error) throw error;
}

export async function deletePublishedArticle(article, editor) {
  const { error } = await supabase.from('articles').delete()
    .eq('id', article.id).eq('status', 'published').eq('updated_at', article.updated_at).select('id').single();
  if (error) throw error;
  if (article.image_path?.startsWith(editor.user.id + '/')) {
    await supabase.storage.from(covers).remove([article.image_path]);
  }
}

export async function signIn(email, password) {
  if (!supabase) throw new Error('Supabase aún no está configurado.');
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;

  const { data: profile, error: profileError } = await supabase
    .from('editor_profiles')
    .select('id,display_name,role,active')
    .eq('id', data.user.id)
    .single();

  if (profileError || !profile?.active) {
    await supabase.auth.signOut();
    throw new Error('La cuenta no tiene permisos editoriales.');
  }

  return { user: data.user, profile };
}

export async function getCurrentEditor() {
  if (!supabase) return null;
  const { data: sessionData } = await supabase.auth.getSession();
  const user = sessionData.session?.user;
  if (!user) return null;

  const { data: profile } = await supabase
    .from('editor_profiles')
    .select('id,display_name,role,active')
    .eq('id', user.id)
    .single();

  return profile?.active ? { user, profile } : null;
}

export async function signOut() {
  if (supabase) await supabase.auth.signOut();
}

export async function requestPasswordReset(email) {
  if (!supabase) throw new Error('Supabase aún no está configurado.');
  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) throw error;
}

export async function updatePassword(password) {
  if (!supabase) throw new Error('Supabase aún no está configurado.');
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

export async function optimizeImage(file) {
  if (!file) return null;
  if (!file.type.startsWith('image/')) throw new Error('Selecciona un archivo de imagen válido.');
  if (file.size > 8 * 1024 * 1024) throw new Error('La imagen no puede superar 8 MB.');

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / bitmap.width, 1000 / bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('No se pudo procesar la imagen.'))),
      'image/webp',
      0.84,
    );
  });
}

export async function createArticleProposal(values, imageFile, editor) {
  if (!supabase || !editor) throw new Error('Debes iniciar sesión como editor.');

  let imagePath = null;
  const imageBlob = await optimizeImage(imageFile);

  if (imageBlob) {
    imagePath = `${editor.user.id}/${crypto.randomUUID()}.webp`;
    const { error: uploadError } = await supabase.storage
      .from(covers)
      .upload(imagePath, imageBlob, { contentType: 'image/webp', upsert: false });
    if (uploadError) throw uploadError;
  }

  const { data, error } = await supabase
    .from('articles')
    .insert({
      title: values.title,
      excerpt: values.excerpt,
      content: values.content,
      category: values.category,
      author_name: editor.profile.display_name,
      author_id: editor.user.id,
      image_path: imagePath,
      status: values.status,
      published_at: values.status === 'published' ? new Date().toISOString() : null,
    })
    .select('id')
    .single();

  if (error) {
    if (imagePath) await supabase.storage.from(covers).remove([imagePath]);
    throw error;
  }
  return data;
}

export async function updateArticle(id, values, imageFile, editor, previousArticle) {
  if (!supabase || !editor) throw new Error('Debes iniciar sesión como editor.');

  let imagePath = null;
  const imageBlob = await optimizeImage(imageFile);
  if (imageBlob) {
    imagePath = `${editor.user.id}/${crypto.randomUUID()}.webp`;
    const { error: uploadError } = await supabase.storage
      .from(covers)
      .upload(imagePath, imageBlob, { contentType: 'image/webp', upsert: false });
    if (uploadError) throw uploadError;
  }

  const changes = {
    title: values.title,
    excerpt: values.excerpt,
    content: values.content,
    category: values.category,
    status: values.status,
  };
  if (imagePath) {
    changes.image_url = null;
    changes.image_path = imagePath;
  }

  const { data, error } = await supabase
    .from('articles')
    .update(changes)
    .eq('id', id)
    .eq('author_id', editor.user.id)
    .eq('updated_at', previousArticle.updated_at)
    .select('id')
    .single();

  if (error) {
    if (imagePath) await supabase.storage.from(covers).remove([imagePath]);
    throw error;
  }
  if (imagePath && previousArticle.image_path) {
    await supabase.storage.from(covers).remove([previousArticle.image_path]);
  }
  return data;
}
