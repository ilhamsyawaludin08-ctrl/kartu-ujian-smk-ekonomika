'use client';

import { useEffect, useMemo, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { createArrear, updateArrear } from '@/app/kasir/arrears/actions';
import { formatRupiah, parseRupiahInput } from '@/lib/format';
import type { ArrearWithStudent, FinanceStudentOption } from '@/types/finance';

interface ArrearFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  students: FinanceStudentOption[];
  existingStudentIds: number[];
  arrear?: ArrearWithStudent | null;
}

export default function ArrearFormModal({
  isOpen,
  onClose,
  students,
  existingStudentIds,
  arrear,
}: ArrearFormModalProps) {
  const isEdit = Boolean(arrear);

  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [initialAmountStr, setInitialAmountStr] = useState('');
  const [remainingAmountStr, setRemainingAmountStr] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setStudentSearch('');
    setPaymentNote('');

    if (arrear) {
      setSelectedStudentId(String(arrear.student_id));
      setInitialAmountStr(String(arrear.initial_amount));
      setRemainingAmountStr(String(arrear.remaining_amount));
      setNotes(arrear.notes || '');
    } else {
      setSelectedStudentId('');
      setInitialAmountStr('');
      setRemainingAmountStr('');
      setNotes('');
    }
  }, [isOpen, arrear]);

  const availableStudents = useMemo(() => {
    const existingSet = new Set(existingStudentIds);
    const q = studentSearch.trim().toLowerCase();
    return students
      .filter((s) => !existingSet.has(s.id))
      .filter((s) => {
        if (!q) return true;
        const classLabel = s.classes ? `${s.classes.class_name} ${s.classes.major}` : '';
        return (
          s.name.toLowerCase().includes(q) ||
          s.nisn.toLowerCase().includes(q) ||
          classLabel.toLowerCase().includes(q)
        );
      });
  }, [students, existingStudentIds, studentSearch]);

  if (!isOpen) return null;

  const parsedInitial = parseRupiahInput(initialAmountStr);
  const parsedRemaining = isEdit ? parseRupiahInput(remainingAmountStr) : parsedInitial;
  const computedPaid =
    parsedInitial !== null && parsedRemaining !== null && parsedRemaining <= parsedInitial
      ? parsedInitial - parsedRemaining
      : null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (parsedInitial === null) {
      setError('Nominal tunggakan awal wajib diisi dengan angka yang valid.');
      return;
    }

    setIsLoading(true);
    let res;

    if (isEdit && arrear) {
      if (parsedRemaining === null) {
        setIsLoading(false);
        setError('Sisa tunggakan wajib diisi dengan angka yang valid.');
        return;
      }
      if (parsedRemaining > parsedInitial) {
        setIsLoading(false);
        setError('Sisa tunggakan tidak boleh melebihi nominal tunggakan awal.');
        return;
      }
      res = await updateArrear(arrear.id, {
        initial_amount: parsedInitial,
        remaining_amount: parsedRemaining,
        notes,
        payment_note: paymentNote,
      });
    } else {
      if (!selectedStudentId) {
        setIsLoading(false);
        setError('Silakan pilih siswa terlebih dahulu.');
        return;
      }
      res = await createArrear({
        student_id: Number(selectedStudentId),
        initial_amount: parsedInitial,
        notes,
      });
    }

    setIsLoading(false);
    if (res.success) {
      onClose();
    } else {
      setError(res.error || 'Terjadi kesalahan saat menyimpan data.');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-xl shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
          <h2 className="text-xl font-bold text-gray-800">
            {isEdit ? 'Edit Data Tunggakan' : 'Tambah Data Tunggakan'}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:bg-gray-100 p-2 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col max-h-[85vh]">
          <div className="overflow-y-auto px-6 py-4 space-y-5 flex-1">
            {error && (
              <div className="p-3 bg-red-50 text-red-700 rounded-lg text-sm border border-red-200">
                {error}
              </div>
            )}

            {isEdit && arrear?.students ? (
              <div className="p-4 rounded-xl bg-purple-50/70 border border-purple-100 space-y-1">
                <p className="text-xs font-semibold text-primary uppercase">Data Siswa</p>
                <p className="text-base font-bold text-gray-900">{arrear.students.name}</p>
                <p className="text-sm text-gray-600">
                  NISN: {arrear.students.nisn} •{' '}
                  {arrear.students.classes
                    ? `${arrear.students.classes.class_name} - ${arrear.students.classes.major}`
                    : '-'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <label className="block text-sm font-medium text-gray-700">
                  Cari & Pilih Siswa
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Ketik nama, NISN, atau kelas untuk memfilter..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-primary focus:border-primary outline-none"
                  />
                </div>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-primary focus:border-primary outline-none bg-white"
                >
                  <option value="" disabled>
                    {availableStudents.length > 0
                      ? `-- Pilih Siswa (${availableStudents.length} tersedia) --`
                      : 'Tidak ada siswa yang tersedia / cocok'}
                  </option>
                  {availableStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nisn} — {s.name} ({s.classes ? `${s.classes.class_name} - ${s.classes.major}` : '-'})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className={`grid grid-cols-1 ${isEdit ? 'md:grid-cols-2' : ''} gap-4`}>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nominal Tunggakan Awal (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  placeholder="Contoh: 5000000"
                  value={initialAmountStr}
                  onChange={(e) => setInitialAmountStr(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary outline-none"
                />
                {parsedInitial !== null && (
                  <p className="text-xs text-gray-500 mt-1">Preview: {formatRupiah(parsedInitial)}</p>
                )}
              </div>

              {isEdit && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Sisa Tunggakan (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    placeholder="Contoh: 2000000"
                    value={remainingAmountStr}
                    onChange={(e) => setRemainingAmountStr(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary outline-none"
                  />
                  {parsedRemaining !== null && (
                    <p className="text-xs text-gray-500 mt-1">Preview: {formatRupiah(parsedRemaining)}</p>
                  )}
                </div>
              )}
            </div>

            {isEdit && computedPaid !== null && (
              <div className="p-3 rounded-xl bg-green-50 border border-green-200 flex items-center justify-between text-sm">
                <span className="text-green-800 font-medium">Total Sudah Dibayar (Otomatis)</span>
                <span className="font-bold text-green-900">{formatRupiah(computedPaid)}</span>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Catatan Tunggakan (Opsional)
              </label>
              <textarea
                rows={2}
                placeholder="Misal: Tunggakan SPP & Ujian Semester Ganjil"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary outline-none text-sm"
              />
            </div>

            {isEdit && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Catatan Riwayat Perubahan (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Misal: Penyesuaian nominal atau cicilan masuk"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary outline-none text-sm"
                />
              </div>
            )}
          </div>

          <div className="px-6 py-4 border-t border-gray-100 flex flex-col sm:flex-row sm:justify-end gap-3 bg-gray-50">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="w-full sm:w-auto px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-xl transition-colors font-medium text-center cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full sm:w-auto justify-center px-6 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl font-medium transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              {isEdit ? 'Simpan Perubahan' : 'Simpan Data'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
