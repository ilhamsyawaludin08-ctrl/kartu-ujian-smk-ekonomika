'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Filter, Edit2, History } from 'lucide-react';
import { getTuArrearPayments } from '@/app/dashboard/finance/actions';
import { formatRupiah, getArrearStatus } from '@/lib/format';
import UpdateArrearModal from './UpdateArrearModal';
import PaymentHistoryModal from '@/components/kasir/PaymentHistoryModal';
import type { ArrearWithStudent, FinanceClassOption } from '@/types/finance';

interface FinanceTableProps {
  arrears: ArrearWithStudent[];
  classes: FinanceClassOption[];
}

export default function FinanceTable({ arrears, classes }: FinanceTableProps) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [editingArrear, setEditingArrear] = useState<ArrearWithStudent | null>(null);
  const [historyArrear, setHistoryArrear] = useState<ArrearWithStudent | null>(null);

  const filteredArrears = useMemo(() => {
    const q = search.trim().toLowerCase();
    return arrears.filter((a) => {
      const s = a.students;
      const classLabel = s?.classes ? `${s.classes.class_name} - ${s.classes.major}` : '';
      const matchSearch =
        !q ||
        (s?.name || '').toLowerCase().includes(q) ||
        (s?.nisn || '').toLowerCase().includes(q) ||
        classLabel.toLowerCase().includes(q);

      const matchClass = classFilter === 'All' || s?.class_id?.toString() === classFilter;
      const status = getArrearStatus(a.initial_amount, a.total_paid, a.remaining_amount);
      const matchStatus = statusFilter === 'All' || status === statusFilter;

      return matchSearch && matchClass && matchStatus;
    });
  }, [arrears, search, classFilter, statusFilter]);

  const summary = useMemo(() => {
    let totalInitial = 0;
    let totalPaid = 0;
    let totalRemaining = 0;
    for (const a of arrears) {
      totalInitial += Number(a.initial_amount) || 0;
      totalPaid += Number(a.total_paid) || 0;
      totalRemaining += Number(a.remaining_amount) || 0;
    }
    const percentPaid =
      totalInitial === 0 ? 0 : Math.min(100, Math.round((totalPaid / totalInitial) * 100));
    return {
      totalStudents: arrears.length,
      totalInitial,
      totalPaid,
      totalRemaining,
      percentPaid,
    };
  }, [arrears]);

  const handleCloseEdit = () => {
    setEditingArrear(null);
    router.refresh();
  };

  const renderStatusBadge = (initial: number, paid: number, remaining: number) => {
    const status = getArrearStatus(initial, paid, remaining);
    if (status === 'Lunas') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-[#D1FAE5] text-green-800">
          Lunas
        </span>
      );
    }
    if (status === 'Cicilan') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-[#FEF9C3] text-yellow-800 border border-yellow-200">
          Cicilan
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800">
        Belum Lunas
      </span>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Administrasi Keuangan</h1>
        <p className="text-sm text-gray-500 mt-1">
          Pantau data tunggakan siswa dari Kasir dan perbarui nominal pembayaran secara langsung.
        </p>
      </div>

      {/* Summary Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
          <p className="text-xs font-semibold text-gray-500 uppercase">Siswa Tercatat</p>
          <p className="text-2xl font-extrabold text-gray-900 mt-1">{summary.totalStudents}</p>
        </div>
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
          <p className="text-xs font-semibold text-gray-500 uppercase">Total Tunggakan Awal</p>
          <p className="text-2xl font-extrabold text-primary mt-1">
            {formatRupiah(summary.totalInitial)}
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
          <p className="text-xs font-semibold text-gray-500 uppercase">
            Total Dibayar ({summary.percentPaid}%)
          </p>
          <p className="text-2xl font-extrabold text-green-700 mt-1">
            {formatRupiah(summary.totalPaid)}
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
          <p className="text-xs font-semibold text-gray-500 uppercase">Total Sisa Tunggakan</p>
          <p className="text-2xl font-extrabold text-red-700 mt-1">
            {formatRupiah(summary.totalRemaining)}
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Cari NISN, nama siswa, atau kelas..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-all"
          />
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto">
          <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-2 focus-within:ring-2 focus-within:ring-primary transition-all flex-1 sm:flex-initial">
            <Filter className="w-4 h-4 text-gray-400 shrink-0 ml-1" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="py-2.5 bg-transparent border-none outline-none text-gray-700 text-sm font-medium focus:ring-0 cursor-pointer w-full sm:w-auto truncate"
            >
              <option value="All">Semua Status</option>
              <option value="Belum Lunas">Belum Lunas</option>
              <option value="Cicilan">Cicilan</option>
              <option value="Lunas">Lunas</option>
            </select>
          </div>

          <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-2 focus-within:ring-2 focus-within:ring-primary transition-all flex-1 sm:flex-initial">
            <Filter className="w-4 h-4 text-gray-400 shrink-0 ml-1" />
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="py-2.5 bg-transparent border-none outline-none text-gray-700 text-sm font-medium focus:ring-0 cursor-pointer w-full sm:w-auto sm:max-w-[220px] truncate"
            >
              <option value="All">Semua Kelas</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id.toString()}>
                  {c.class_name} - {c.major}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Table (Read + Update Only) */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-6 py-4 font-semibold text-sm text-gray-600">NISN</th>
                <th className="px-6 py-4 font-semibold text-sm text-gray-600">Nama Siswa</th>
                <th className="px-6 py-4 font-semibold text-sm text-gray-600">Kelas / Jurusan</th>
                <th className="px-6 py-4 font-semibold text-sm text-gray-600">Tunggakan Awal</th>
                <th className="px-6 py-4 font-semibold text-sm text-gray-600">Total Dibayar</th>
                <th className="px-6 py-4 font-semibold text-sm text-gray-600">Sisa Tunggakan</th>
                <th className="px-6 py-4 font-semibold text-sm text-gray-600">Status</th>
                <th className="px-6 py-4 font-semibold text-sm text-gray-600 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredArrears.length > 0 ? (
                filteredArrears.map((row) => {
                  const s = row.students;
                  const classLabel = s?.classes
                    ? `${s.classes.class_name} - ${s.classes.major}`
                    : '-';
                  return (
                    <tr key={row.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="px-6 py-4 text-sm font-medium text-gray-700">
                        {s?.nisn || '-'}
                      </td>
                      <td className="px-6 py-4 text-sm font-bold text-gray-900">
                        {s?.name || '-'}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">{classLabel}</td>
                      <td className="px-6 py-4 text-sm font-medium text-gray-700">
                        {formatRupiah(row.initial_amount)}
                      </td>
                      <td className="px-6 py-4 text-sm font-semibold text-green-700">
                        {formatRupiah(row.total_paid)}
                      </td>
                      <td className="px-6 py-4 text-sm font-bold text-red-700">
                        {formatRupiah(row.remaining_amount)}
                      </td>
                      <td className="px-6 py-4">
                        {renderStatusBadge(row.initial_amount, row.total_paid, row.remaining_amount)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setHistoryArrear(row)}
                            className="p-1.5 text-purple-600 hover:bg-purple-50 rounded-lg transition-colors cursor-pointer"
                            title="Lihat Riwayat Pembayaran"
                          >
                            <History className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => setEditingArrear(row)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer"
                            title="Edit Nominal Tunggakan"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            Edit Nominal
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-gray-500">
                    Belum ada data tunggakan siswa dari Kasir.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <UpdateArrearModal
        isOpen={Boolean(editingArrear)}
        onClose={handleCloseEdit}
        arrear={editingArrear}
      />

      <PaymentHistoryModal
        isOpen={Boolean(historyArrear)}
        onClose={() => setHistoryArrear(null)}
        arrear={historyArrear}
        fetchPayments={getTuArrearPayments}
      />
    </div>
  );
}
