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
  const [mode, setMode] = useState<'payment' | 'remaining'>('payment');
  const [amountStr, setAmountStr] = useState('');
  const [note, setNote] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !arrear) return;
    setMode('payment');
    setAmountStr('');
    setNote('');
    setError(null);
  }, [isOpen, arrear]);

  if (!isOpen || !arrear) return null;

  const s = arrear.students;
  const classLabel = s?.classes ? `${s.classes.class_name} - ${s.classes.major}` : '-';
  const parsedAmount = parseRupiahInput(amountStr);

  let previewRemaining: number | null = null;
  let previewDelta: number | null = null;

  if (parsedAmount !== null) {
    if (mode === 'payment') {
      if (parsedAmount <= arrear.remaining_amount) {
        previewRemaining = arrear.remaining_amount - parsedAmount;
        previewDelta = parsedAmount;
      }
    } else {
      if (parsedAmount <= arrear.initial_amount) {
        previewRemaining = parsedAmount;
        previewDelta = arrear.remaining_amount - parsedAmount;
      }
    }
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (parsedAmount === null) {
      setError('Masukkan nominal angka yang valid.');
      return;
    }

    setIsLoading(true);
    const res = await updateTuArrearNominal(arrear.id, {
      mode,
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
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-purple-200/60 text-xs">
              <div>
                <p className="text-gray-500">Awal</p>
                <p className="font-bold text-gray-900">{formatRupiah(arrear.initial_amount)}</p>
              </div>
              <div>
                <p className="text-gray-500">Terbayar</p>
                <p className="font-bold text-green-700">{formatRupiah(arrear.total_paid)}</p>
              </div>
              <div>
                <p className="text-gray-500">Sisa Saat Ini</p>
                <p className="font-bold text-red-700">{formatRupiah(arrear.remaining_amount)}</p>
              </div>
            </div>
          </div>

          {/* 2 Tab Mode */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('payment');
                setAmountStr('');
                setError(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                mode === 'payment'
                  ? 'bg-white text-primary shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Catat Pembayaran
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('remaining');
                setAmountStr(String(arrear.remaining_amount));
                setError(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                mode === 'remaining'
                  ? 'bg-white text-primary shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Ubah Sisa Langsung
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {mode === 'payment'
                ? 'Nominal Pembayaran Masuk (Rp)'
                : 'Nominal Sisa Tunggakan Baru (Rp)'}
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              placeholder={mode === 'payment' ? 'Contoh: 3000000' : 'Contoh: 2000000'}
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary outline-none"
            />
          </div>

          {previewRemaining !== null && previewDelta !== null && (
            <div className="p-3.5 rounded-xl bg-green-50 border border-green-200 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-green-800">
                  {previewDelta >= 0 ? 'Pembayaran Tercatat:' : 'Penambahan Sisa:'}
                </span>
                <span className="font-bold text-green-900">
                  {previewDelta >= 0
                    ? `+${formatRupiah(previewDelta)}`
                    : formatRupiah(Math.abs(previewDelta))}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-green-800">Sisa Tunggakan Terbaru:</span>
                <span className="font-bold text-gray-900">{formatRupiah(previewRemaining)}</span>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Catatan Pembayaran (Opsional)
            </label>
            <input
              type="text"
              placeholder="Misal: Cicilan tahap 1 via TU"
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
