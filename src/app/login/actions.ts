'use server';

import { createClient } from '@/lib/supabase/server';
import { getUserRole } from '@/lib/auth';
import { redirect } from 'next/navigation';

export async function loginAction(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { error: 'Email dan password wajib diisi.' };
  }

  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: 'Email atau password salah.' };
  }

  if (getUserRole(data.user) === 'kasir') {
    await supabase.auth.signOut();
    return { error: 'Akun ini terdaftar sebagai Kasir. Silakan login melalui Portal Kasir.' };
  }

  // Jika berhasil, arahkan ke dashboard TU
  redirect('/dashboard');
}
