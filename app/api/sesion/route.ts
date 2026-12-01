import { cookies } from 'next/headers';
import { COOKIE_USUARIO, USUARIO_VALIDO } from '@/lib/supabase';

/**
 * Recordar la cuenta en una cookie que pone el servidor (Safari borra lo que guarda la página
 * si pasan días sin abrirla, pero no estas cookies).
 * - POST  { refresh_token, usuario }: guarda la llave para renovar la sesión y el @usuario.
 * - PUT   : si la página perdió la sesión, la renueva con la llave guardada y la regresa.
 * - DELETE: al salir, borra todo.
 */
const LLAVE = 'paha-llave';
const UN_ANIO = 60 * 60 * 24 * 400;
const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CLAVE_SB = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const opciones = (ruta: string) => ({
  httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: ruta, maxAge: UN_ANIO,
});

async function guardar(llave: string, usuario?: string | null) {
  const c = await cookies();
  c.set(LLAVE, llave, opciones('/api/sesion'));
  if (usuario && USUARIO_VALIDO.test(usuario)) c.set(COOKIE_USUARIO, usuario, opciones('/'));
}

async function borrar() {
  const c = await cookies();
  c.set(LLAVE, '', { ...opciones('/api/sesion'), maxAge: 0 });
  c.set(COOKIE_USUARIO, '', { ...opciones('/'), maxAge: 0 });
}

export async function POST(req: Request) {
  const cuerpo = (await req.json().catch(() => null)) as { refresh_token?: unknown; usuario?: unknown } | null;
  const llave = typeof cuerpo?.refresh_token === 'string' ? cuerpo.refresh_token : '';
  if (!llave || llave.length > 200) return Response.json({ ok: false }, { status: 400 });
  await guardar(llave, typeof cuerpo?.usuario === 'string' ? cuerpo.usuario : null);
  return Response.json({ ok: true });
}

export async function PUT() {
  if (!URL_SB || !CLAVE_SB) return Response.json({ sesion: null });
  const llave = (await cookies()).get(LLAVE)?.value;
  if (!llave) return Response.json({ sesion: null });
  const r = await fetch(`${URL_SB}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: { apikey: CLAVE_SB, 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: llave }),
    cache: 'no-store',
  });
  if (!r.ok) {
    // La llave ya no sirve (se cerró la sesión en otro lado): se olvida
    if (r.status === 400 || r.status === 401) await borrar();
    return Response.json({ sesion: null });
  }
  const s = (await r.json()) as { access_token: string; refresh_token: string };
  await guardar(s.refresh_token);
  return Response.json({ sesion: { access_token: s.access_token, refresh_token: s.refresh_token } });
}

export async function DELETE() {
  await borrar();
  return Response.json({ ok: true });
}
