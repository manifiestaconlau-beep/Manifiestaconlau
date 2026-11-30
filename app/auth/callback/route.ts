import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';

// Esta ruta recibe al usuario justo después de que hace clic en el magic
// link del email. Supabase le agrega un parámetro `code` a la URL, y acá
// lo canjeamos por una sesión real antes de mandarla al dashboard.
export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');

  if (code) {
    const cookieStore = cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get(name: string) {
            return cookieStore.get(name)?.value;
          },
          set(name: string, value: string, options: CookieOptions) {
            cookieStore.set({ name, value, ...options });
          },
          remove(name: string, options: CookieOptions) {
            cookieStore.set({ name, value: '', ...options });
          },
        },
      }
    );

    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      // Link vencido, ya usado, o abierto en otro navegador/dispositivo
      return NextResponse.redirect(new URL('/login?error=link', requestUrl.origin));
    }
  }

  return NextResponse.redirect(new URL('/dashboard', requestUrl.origin));
}
