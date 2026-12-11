'use server';

import { createClient } from '@/lib/supabase/server';
import { getUserRole } from '@/lib/auth';
import { redirect } from 'next/navigation';

export async function kasirLoginAction(formData: FormData) {
  const email = (formData.get('email') as string | null)?.trim() || '';
  const password = (formData.get('password') as string | null) || '';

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

  if (getUserRole(data.user) !== 'kasir') {
    await supabase.auth.signOut();
    return { error: 'Akun ini bukan akun Kasir. Silakan login melalui Login TU / Guru.' };
  }

  redirect('/kasir');
}
