import { createClient } from '@/lib/supabase/server';

export type UserRole = 'tu' | 'kasir';

/**
 * Resolve role safely from Supabase Auth app_metadata.
 * Defaults to 'tu' when role is unset so legacy TU accounts remain compatible.
 */
export function getUserRole(
  user: { app_metadata?: Record<string, unknown> } | null | undefined
): UserRole {
  return user?.app_metadata?.role === 'kasir' ? 'kasir' : 'tu';
}

/** Retrieve current Supabase client, user, and resolved role. */
export async function getAuthenticatedUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return {
    supabase,
    user,
    role: user ? getUserRole(user) : null,
  };
}

/** Verify both authentication and exact expected role inside Server Actions. */
export async function requireRole(expectedRole: UserRole) {
  const { supabase, user, role } = await getAuthenticatedUser();

  if (!user) {
    return {
      authorized: false as const,
      error: 'Sesi login tidak valid atau telah berakhir. Silakan login kembali.',
    };
  }

  if (role !== expectedRole) {
    return {
      authorized: false as const,
      error: 'Anda tidak memiliki hak akses untuk melakukan tindakan ini.',
    };
  }

  return {
    authorized: true as const,
    supabase,
    user,
    role,
  };
}
