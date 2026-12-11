'use client';

import { useEffect, useState } from 'react';
import { X, History, Loader2 } from 'lucide-react';
import { formatRupiah } from '@/lib/format';
import type { ArrearPaymentRecord, ArrearWithStudent } from '@/types/finance';

interface PaymentHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  arrear: ArrearWithStudent | null;
  fetchPayments: (arrearId: number) => Promise<{ success: boolean; data?: ArrearPaymentRecord[]; error?: string }>;
}

export default function PaymentHistoryModal({
  isOpen,
  onClose,
  arrear,
  fetchPayments,
}: PaymentHistoryModalProps) {
  const [payments, setPayments] = useState<ArrearPaymentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !arrear) return;

    let active = true;
    setIsLoading(true);
    setError(null);

    fetchPayments(arrear.id).then((res) => {
      if (!active) return;
      if (res.success) {
        setPayments(res.data || []);
      } else {
        setError(res.error || 'Gagal memuat riwayat pembayaran.');
      }
      setIsLoading(false);
    });

    return () => {
      active = false;
    };
  }, [isOpen, arrear, fetchPayments]);

  if (!isOpen || !arrear) return null;

  const student = arrear.students;
  const classLabel = student?.classes
    ? `${student.classes.class_name} - ${student.classes.major}`
    : '-';

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-xl flex flex-col max-h-[85vh]">
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/60 rounded-t-2xl">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-purple-100 text-primary rounded-lg">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Riwayat Pembayaran</h2>
              <p className="text-xs text-gray-500">
                {student?.name || '-'} ({student?.nisn || '-'}) • {classLabel}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:bg-gray-200 p-2 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Ringkasan */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200">
              <p className="text-xs text-gray-500 mb-1">Tunggakan Awal</p>
              <p className="text-sm font-bold text-gray-900">{formatRupiah(arrear.initial_amount)}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-green-50 border border-green-200">
              <p className="text-xs text-green-700 mb-1">Total Dibayar</p>
              <p className="text-sm font-bold text-green-800">{formatRupiah(arrear.total_paid)}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200">
              <p className="text-xs text-red-700 mb-1">Sisa Tunggakan</p>
              <p className="text-sm font-bold text-red-800">{formatRupiah(arrear.remaining_amount)}</p>
            </div>
          </div>

          {arrear.notes && (
            <div className="p-3 rounded-xl bg-purple-50/60 border border-purple-100 text-xs text-gray-700">
              <span className="font-semibold text-primary">Catatan Tunggakan:</span> {arrear.notes}
            </div>
          )}

          {/* List riwayat */}
          {isLoading ? (
            <div className="flex items-center justify-center py-10 text-gray-500 gap-2 text-sm">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
              Memuat riwayat...
            </div>
          ) : error ? (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
              {error}
            </div>
          ) : payments.length > 0 ? (
            <div className="space-y-3">
              {payments.map((p) => (
                <div key={p.id} className="p-4 rounded-xl border border-gray-200 bg-white space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-green-700">
                      {p.amount_paid >= 0
                        ? `Pembayaran / Pengurangan: ${formatRupiah(p.amount_paid)}`
                        : `Penambahan Sisa: ${formatRupiah(Math.abs(p.amount_paid))}`}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                        p.recorded_by_role === 'tu'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-purple-100 text-purple-800'
                      }`}
                    >
                      Diubah oleh {p.recorded_by_role}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600">
                    Sisa sebelum: <strong>{formatRupiah(p.previous_remaining)}</strong> → Sisa sesudah:{' '}
                    <strong className="text-gray-900">{formatRupiah(p.new_remaining)}</strong>
                  </p>
                  {p.note && <p className="text-xs text-gray-500">Catatan: {p.note}</p>}
                  <p className="text-[11px] text-gray-400">
                    {new Date(p.created_at).toLocaleString('id-ID')}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-sm text-gray-500 border border-dashed border-gray-200 rounded-xl">
              Belum ada riwayat perubahan atau pembayaran untuk siswa ini.
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-100 flex justify-end bg-gray-50 rounded-b-2xl">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl font-medium text-sm transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
