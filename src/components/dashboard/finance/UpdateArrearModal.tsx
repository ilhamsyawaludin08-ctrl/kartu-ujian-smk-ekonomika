'use client';

import { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { updateTuArrearNominal } from '@/app/dashboard/finance/actions';
import { formatRupiah, parseRupiahInput } from '@/lib/format';
import type { ArrearWithStudent } from '@/types/finance';

interface UpdateArrearModalProps {
  isOpen: boolean;
  onClose: () => void;
  arrear: ArrearWithStudent | null;
}

export default function UpdateArrearModal({
  isOpen,
  onClose,
  arrear,
}: UpdateArrearModalProps) {
  const [amountStr, setAmountStr] = useState('');
  const [note, setNote] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !arrear) return;
    setAmountStr(String(arrear.remaining_amount));
    setNote('');
    setError(null);
  }, [isOpen, arrear]);

  if (!isOpen || !arrear) return null;

  const s = arrear.students;
  const classLabel = s?.classes ? `${s.classes.class_name} - ${s.classes.major}` : '-';
  const parsedAmount = parseRupiahInput(amountStr);
  const delta = parsedAmount !== null ? arrear.remaining_amount - parsedAmount : null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (parsedAmount === null) {
      setError('Masukkan nominal angka yang valid.');
      return;
    }

    setIsLoading(true);
    const res = await updateTuArrearNominal(arrear.id, {
      amount: parsedAmount,
      note,
    });
    setIsLoading(false);

    if (res.success) {
      onClose();
    } else {
      setError(res.error || 'Gagal memperbarui nominal tunggakan.');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
          <div>
            <h2 className="text-xl font-bold text-gray-800">Update Nominal Tunggakan</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Perubahan langsung tersinkron ke Dashboard Kasir.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:bg-gray-100 p-2 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3 bg-red-50 text-red-700 rounded-lg text-sm border border-red-200">
              {error}
            </div>
          )}

          {/* Info Siswa */}
          <div className="p-4 rounded-xl bg-purple-50/70 border border-purple-100 space-y-2">
            <div>
              <p className="text-sm font-bold text-gray-900">{s?.name || '-'}</p>
              <p className="text-xs text-gray-600">
                NISN: {s?.nisn || '-'} • {classLabel}
              </p>
            </div>
            <div className="pt-2 border-t border-purple-200/60 flex items-center justify-between text-xs">
              <span className="text-gray-600">Nominal Tunggakan Saat Ini</span>
              <span className="font-bold text-red-700 text-sm">
                {formatRupiah(arrear.remaining_amount)}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Nominal Tunggakan Baru (Rp)
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              placeholder="Contoh: 2000000"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary outline-none"
            />
          </div>

          {parsedAmount !== null && delta !== null && (
            <div className="p-3.5 rounded-xl bg-green-50 border border-green-200 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-green-800">Nominal Tunggakan Baru:</span>
                <span className="font-bold text-gray-900">{formatRupiah(parsedAmount)}</span>
              </div>
              {delta !== 0 && (
                <div className="flex justify-between">
                  <span className="text-green-800">Selisih Perubahan:</span>
                  <span className="font-bold text-green-900">
                    {delta > 0
                      ? `-${formatRupiah(delta)}`
                      : `+${formatRupiah(Math.abs(delta))}`}
                  </span>
                </div>
              )}
              {parsedAmount === 0 && (
                <p className="text-xs font-semibold text-green-700 pt-1">
                  Status akan menjadi Lunas.
                </p>
              )}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Catatan (Opsional)
            </label>
            <input
              type="text"
              placeholder="Misal: Sudah membayar Rp3.000.000 di TU"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary outline-none text-sm"
            />
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:justify-end gap-3 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="w-full sm:w-auto px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-xl transition-colors font-medium text-center cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full sm:w-auto justify-center px-6 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl font-medium transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              Simpan Pembaruan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
