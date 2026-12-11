'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Image from 'next/image';
import {
  LayoutDashboard,
  Wallet,
  UserCog,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { kasirLogoutAction } from '@/app/kasir/actions';

interface KasirSidebarProps {
  userName: string;
}

const navigation = [
  { name: 'Dashboard', href: '/kasir', icon: LayoutDashboard },
  { section: 'KEUANGAN' },
  { name: 'Data Tunggakan', href: '/kasir/arrears', icon: Wallet },
  { section: 'AKUN' },
  { name: 'Edit Profil', href: '/kasir/profile', icon: UserCog },
];

export default function KasirSidebar({ userName }: KasirSidebarProps) {
  const pathname = usePathname();
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const NavLinks = () => (
    <>
      <div className="space-y-1">
        {navigation.map((item, index) => {
          if (item.section) {
            return (
              <div key={`section-${index}`} className="px-4 pt-6 pb-2">
                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                  {item.section}
                </span>
              </div>
            );
          }

          const isActive =
            item.href === '/kasir'
              ? pathname === '/kasir'
              : pathname === item.href || (item.href && pathname.startsWith(item.href + '/'));

          const Icon = item.icon!;
          return (
            <Link
              key={item.name}
              href={item.href as string}
              onClick={() => setIsMobileOpen(false)}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                isActive
                  ? 'bg-primary text-white font-medium shadow-md shadow-primary/20'
                  : 'text-gray-600 hover:bg-primary/10 hover:text-primary font-medium'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-gray-500'}`} />
              {item.name}
            </Link>
          );
        })}
      </div>

      <div className="mt-auto pt-6 border-t border-gray-100 pb-4">
        <div className="px-4 mb-4">
          <p className="text-sm font-semibold text-gray-800 truncate">{userName}</p>
          <p className="text-xs text-gray-500">Kasir • SMK Ekonomika</p>
        </div>
        <form action={kasirLogoutAction}>
          <button
            type="submit"
            className="w-full flex items-center gap-3 px-4 py-2 text-red-600 hover:bg-red-50 rounded-xl transition-colors font-semibold cursor-pointer"
          >
            <LogOut className="w-5 h-5" strokeWidth={2.5} />
            Keluar
          </button>
        </form>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile Topbar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-white border-b border-gray-200 z-40 flex items-center justify-between px-4 shadow-sm">
        <div className="flex items-center gap-3">
          <Image src="/images/logo.png" alt="Logo" width={36} height={36} className="object-contain" />
          <span className="font-extrabold text-primary text-lg">SMK Ekonomika</span>
        </div>
        <button
          onClick={() => setIsMobileOpen(!isMobileOpen)}
          className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
          aria-label="Toggle Menu"
        >
          {isMobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Sidebar Overlay */}
      {isMobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-40 transition-opacity"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`
          fixed top-0 left-0 h-screen w-72 bg-white border-r border-gray-200 z-50 flex flex-col transition-transform duration-300 ease-in-out shadow-lg lg:shadow-none
          ${isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        {/* Sidebar Header */}
        <div className="py-8 flex flex-col items-center justify-center px-4 border-b border-gray-100 bg-white">
          <div className="relative w-32 h-32 flex-shrink-0 mb-4">
            <Image src="/logo.png" alt="Logo SMK Ekonomika" fill className="object-contain" sizes="128px" priority />
          </div>
          <div className="flex flex-col justify-center text-center">
            <span className="text-xs font-bold text-[#5c2b90] uppercase tracking-widest">
              PORTAL KASIR KEUANGAN
            </span>
          </div>
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col">
          <NavLinks />
        </div>
      </aside>
    </>
  );
}
