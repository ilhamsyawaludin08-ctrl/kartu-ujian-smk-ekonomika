import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { getUserRole } from '@/lib/auth'

/**
 * Supabase client untuk Middleware (middleware.ts).
 * Bertanggung jawab menyegarkan session cookie agar tidak expired
 * di antara request Server Component dan Client Component.
 *
 * Referensi: https://supabase.com/docs/guides/auth/server-side/nextjs
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Refresh session — jangan hapus baris ini.
  // Tanpa ini, user yang sudah login bisa ter-logout secara tidak terduga.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const pathname = request.nextUrl.pathname
  const role = user ? getUserRole(user) : null

  const isDashboardRoute = pathname === '/dashboard' || pathname.startsWith('/dashboard/')
  const isKasirRoute = pathname === '/kasir' || pathname.startsWith('/kasir/')
  const isTuLoginRoute = pathname === '/login'
  const isKasirLoginRoute = pathname === '/login/kasir'

  // Proteksi rute /dashboard/* (khusus TU)
  if (isDashboardRoute) {
    if (!user) {
      const loginUrl = request.nextUrl.clone()
      loginUrl.pathname = '/login'
      return NextResponse.redirect(loginUrl)
    }
    if (role === 'kasir') {
      const kasirUrl = request.nextUrl.clone()
      kasirUrl.pathname = '/kasir'
      return NextResponse.redirect(kasirUrl)
    }
  }

  // Proteksi rute /kasir/* (khusus Kasir)
  if (isKasirRoute) {
    if (!user) {
      const kasirLoginUrl = request.nextUrl.clone()
      kasirLoginUrl.pathname = '/login/kasir'
      return NextResponse.redirect(kasirLoginUrl)
    }
    if (role !== 'kasir') {
      const dashboardUrl = request.nextUrl.clone()
      dashboardUrl.pathname = '/dashboard'
      return NextResponse.redirect(dashboardUrl)
    }
  }

  // Redirect user yang sudah login dari halaman login ke dashboard masing-masing
  if ((isTuLoginRoute || isKasirLoginRoute) && user) {
    const targetUrl = request.nextUrl.clone()
    targetUrl.pathname = role === 'kasir' ? '/kasir' : '/dashboard'
    return NextResponse.redirect(targetUrl)
  }

  return supabaseResponse
}
