import KasirSidebar from '@/components/kasir/KasirSidebar';
import KasirNavbar from '@/components/kasir/KasirNavbar';
import { getAuthenticatedUser } from '@/lib/auth';
import { redirect } from 'next/navigation';

export default async function KasirLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, role } = await getAuthenticatedUser();

  if (!user) {
    redirect('/login/kasir');
  }

  if (role !== 'kasir') {
    redirect('/dashboard');
  }

  const userName = (user.user_metadata?.full_name as string) || 'Kasir SMK Ekonomika';
  const email = user.email || '';

  return (
    <div className="min-h-screen bg-[#F3E8FF] flex">
      <KasirSidebar userName={userName} />

      <div className="flex-1 lg:ml-72 flex flex-col min-h-screen">
        <KasirNavbar userName={userName} email={email} />
        <main className="flex-1 p-4 lg:p-8 mt-16 lg:mt-0">
          <div className="max-w-7xl mx-auto w-full">
            {children}
          </div>
        </main>

        <footer className="w-full py-4 text-center mt-auto print:hidden">
          <p className="text-gray-500 text-sm font-medium">© 2026 SMK Ekonomika. All rights reserved.</p>
        </footer>
      </div>
    </div>
  );
}
