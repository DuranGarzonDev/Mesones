import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const origin = 'https://durangarzondev.github.io';
const headers = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};
const reply = (status: number, message: string) => Response.json({ message }, { status, headers });

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return reply(405, 'Método no permitido.');
  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return reply(401, 'Inicia sesión.');

  const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await client.auth.getUser(token);
  if (authError || !user) return reply(401, 'Sesión no válida.');
  const { data: profile, error: profileError } = await client.from('editor_profiles').select('role,active').eq('id', user.id).maybeSingle();
  if (profileError) {
    console.error('Error al consultar el perfil editorial', profileError.code);
    return reply(500, 'No se pudo comprobar el perfil editorial. Intenta de nuevo.');
  }
  if (!profile?.active || profile.role !== 'admin') return reply(403, 'Solo un administrador activo puede invitar.');

  const body = await request.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || name.length < 2 || name.length > 80) {
    return reply(400, 'Revisa el nombre y el correo.');
  }

  const { data, error } = await client.auth.admin.inviteUserByEmail(email, { redirectTo: origin + '/Mesones/' });
  if (error || !data.user) return reply(error?.status === 429 ? 429 : 422, 'Supabase no pudo enviar la invitación. Revisa si el correo ya tiene cuenta o si se alcanzó el límite de envíos.');
  const result = await client.from('editor_profiles').upsert({
    id: data.user.id, display_name: name, role: 'editor', active: true,
  }, { onConflict: 'id', ignoreDuplicates: true });
  if (result.error) return reply(500, 'Se envió el correo, pero el perfil editorial quedó pendiente. Revisa el usuario en Supabase.');
  return reply(200, 'Invitación enviada con el rol de proponente.');
});
