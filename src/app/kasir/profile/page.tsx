import { getKasirProfile } from './actions';
import KasirProfileForm from '@/components/kasir/KasirProfileForm';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function KasirProfilePage() {
  const profile = await getKasirProfile();

  if (!profile) {
    redirect('/login/kasir');
  }

  return <KasirProfileForm profile={profile} />;
}
