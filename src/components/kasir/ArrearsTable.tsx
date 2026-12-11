'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  Plus,
  Filter,
  Edit2,
  Trash2,
  FileSpreadsheet,
  Download,
  History,
} from 'lucide-react';
import { deleteArrear, getKasirArrearPayments } from '@/app/kasir/arrears/actions';
import { downloadArrearTemplateExcel } from '@/lib/arrearTemplate';
import { formatRupiah, getArrearStatus } from '@/lib/format';
import ArrearFormModal from './ArrearFormModal';
import ArrearImportModal from './ArrearImportModal';
import PaymentHistoryModal from './PaymentHistoryModal';
import type {
  ArrearWithStudent,
  FinanceClassOption,
  FinanceStudentOption,
} from '@/types/finance';

interface ArrearsTableProps {
  arrears: ArrearWithStudent[];
  students: FinanceStudentOption[];
  classes: FinanceClassOption[];
}

export default function ArrearsTable({ arrears, students, classes }: ArrearsTableProps) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [editingArrear, setEditingArrear] = useState<ArrearWithStudent | null>(null);
  const [historyArrear, setHistoryArrear] = useState<ArrearWithStudent | null>(null);

  const existingStudentIds = useMemo(
    () => arrears.map((a) => a.student_id),
    [arrears]
  );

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

  const handleDelete = async (row: ArrearWithStudent) => {
    const name = row.students?.name || 'siswa ini';
    if (!confirm(`Apakah Anda yakin ingin menghapus data tunggakan untuk ${name}?`)) return;
    const res = await deleteArrear(row.id);
    if (!res.success) {
      alert('Gagal menghapus data tunggakan: ' + (res.error || 'Terjadi kesalahan.'));
    } else {
      router.refresh();
    }
  };

  const openAdd = () => {
    setEditingArrear(null);
    setIsFormOpen(true);
  };

  const openEdit = (row: ArrearWithStudent) => {
    setEditingArrear(row);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingArrear(null);
    router.refresh();
  };

  const handleCloseImport = () => {
    setIsImportOpen(false);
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
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Data Tunggakan Siswa</h1>
          <p className="text-sm text-gray-500 mt-1">
            Kelola tunggakan siswa, import Excel, dan pantau pembayaran bersama TU.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
          <button
            onClick={downloadArrearTemplateExcel}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-xl transition-colors font-semibold text-sm border border-purple-200 w-full sm:w-auto cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Template Excel
          </button>
          <button
            onClick={() => setIsImportOpen(true)}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-green-50 hover:bg-green-100 text-green-700 rounded-xl transition-colors font-semibold text-sm border border-green-200 w-full sm:w-auto cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Import Excel
          </button>
          <button
            onClick={openAdd}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-primary hover:bg-primary-dark text-white rounded-xl transition-colors font-semibold text-sm shadow-sm hover:shadow-md hover:-translate-y-0.5 w-full sm:w-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Tunggakan
          </button>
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

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-6 py-4 font-semibold text-sm text-gray-600">Nama Siswa</th>
                <th className="px-6 py-4 font-semibold text-sm text-gray-600">NISN</th>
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
                      <td className="px-6 py-4 text-sm font-bold text-gray-900">
                        {s?.name || '-'}
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-gray-700">
                        {s?.nisn || '-'}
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
                            onClick={() => openEdit(row)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title="Edit Tunggakan"
                          >
                            <Edit2 className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => handleDelete(row)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            title="Hapus Data"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-gray-500">
                    Tidak ada data tunggakan siswa yang ditemukan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ArrearFormModal
        isOpen={isFormOpen}
        onClose={handleCloseForm}
        students={students}
        existingStudentIds={existingStudentIds}
        arrear={editingArrear}
      />

      <ArrearImportModal
        isOpen={isImportOpen}
        onClose={handleCloseImport}
        students={students}
        existingStudentIds={existingStudentIds}
      />

      <PaymentHistoryModal
        isOpen={Boolean(historyArrear)}
        onClose={() => setHistoryArrear(null)}
        arrear={historyArrear}
        fetchPayments={getKasirArrearPayments}
      />
    </div>
  );
}
