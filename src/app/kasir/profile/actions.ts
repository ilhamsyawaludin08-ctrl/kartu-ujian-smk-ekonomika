'use server';

import { requireRole } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient as createStatelessClient } from '@supabase/supabase-js';
import { revalidatePath } from 'next/cache';

export async function getKasirProfile() {
  const auth = await requireRole('kasir');
  if (!auth.authorized) return null;

  const { user } = auth;
  return {
    id: user.id,
    email: user.email || '',
    fullName: (user.user_metadata?.full_name as string) || 'Kasir SMK Ekonomika',
    username: (user.user_metadata?.username as string) || 'kasir',
    role: 'kasir',
  };
}

export async function updateKasirProfile(formData: FormData) {
  const auth = await requireRole('kasir');
  if (!auth.authorized) {
    return { success: false as const, error: auth.error };
  }

  const fullName = String(formData.get('fullName') || '').trim();
  const email = String(formData.get('email') || '').trim().toLowerCase();

  if (!fullName) {
    return { success: false as const, error: 'Nama lengkap wajib diisi.' };
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false as const, error: 'Format email tidak valid.' };
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      success: false as const,
      error: 'Konfigurasi server SUPABASE_SERVICE_ROLE_KEY belum tersedia.',
    };
  }

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(auth.user.id, {
    email,
    email_confirm: true,
    user_metadata: {
      ...(auth.user.user_metadata || {}),
      full_name: fullName,
    },
  });

  if (error) {
    return { success: false as const, error: error.message };
  }

  await auth.supabase.auth.refreshSession();
  revalidatePath('/kasir');
  revalidatePath('/kasir/profile');
  return { success: true as const };
}

export async function updateKasirPassword(formData: FormData) {
  const auth = await requireRole('kasir');
  if (!auth.authorized) {
    return { success: false as const, error: auth.error };
  }

  const currentPassword = String(formData.get('currentPassword') || '');
  const newPassword = String(formData.get('newPassword') || '');
  const confirmPassword = String(formData.get('confirmPassword') || '');

  if (!currentPassword || !newPassword || !confirmPassword) {
    return { success: false as const, error: 'Semua kolom password wajib diisi.' };
  }
  if (newPassword.length < 6) {
    return { success: false as const, error: 'Password baru minimal 6 karakter.' };
  }
  if (newPassword !== confirmPassword) {
    return { success: false as const, error: 'Konfirmasi password baru tidak cocok.' };
  }

  const email = auth.user.email;
  if (!email) {
    return { success: false as const, error: 'Email akun tidak ditemukan.' };
  }

  // Verifikasi password lama tanpa menimpa session cookie aktif
  const stateless = createStatelessClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );

  const { error: verifyErr } = await stateless.auth.signInWithPassword({
    email,
    password: currentPassword,
  });

  if (verifyErr) {
    return { success: false as const, error: 'Password saat ini salah.' };
  }

  const { error: updateErr } = await auth.supabase.auth.updateUser({
    password: newPassword,
  });

  if (updateErr) {
    return { success: false as const, error: updateErr.message };
  }

  return { success: true as const };
}
