import { requireRole } from '@/lib/auth';
import { formatRupiah, getArrearStatus } from '@/lib/format';
import { AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface ClassSummary {
  classKey: string;
  classLabel: string;
  studentCount: number;
  initialTotal: number;
  paidTotal: number;
  remainingTotal: number;
}

export default async function KasirDashboardPage() {
  const auth = await requireRole('kasir');
  if (!auth.authorized) {
    redirect('/login/kasir');
  }

  const { supabase } = auth;

  const [arrearsRes, paymentsRes] = await Promise.all([
    supabase
      .from('student_arrears')
      .select('id, student_id, initial_amount, total_paid, remaining_amount, updated_at, students(id, nisn, name, class_id, classes(id, class_name, major))')
      .order('updated_at', { ascending: false }),
    supabase
      .from('student_arrear_payments')
      .select('id, amount_paid, previous_remaining, new_remaining, note, recorded_by_role, created_at, students(nisn, name)')
      .order('created_at', { ascending: false })
      .limit(5),
  ]);

  if (arrearsRes.error || paymentsRes.error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] bg-white rounded-2xl border border-red-200 shadow-sm p-6 text-center">
        <AlertCircle className="w-12 h-12 text-red-500 mb-4" />
        <h2 className="text-xl font-bold text-gray-900 mb-2">Gagal Memuat Dashboard Kasir</h2>
        <p className="text-gray-500">Terjadi kesalahan saat mengambil data keuangan dari sistem.</p>
      </div>
    );
  }

  const arrears = (arrearsRes.data || []) as any[];
  const recentPayments = (paymentsRes.data || []) as any[];

  let totalInitial = 0;
  let totalPaid = 0;
  let totalRemaining = 0;
  let lunasCount = 0;
  let cicilanCount = 0;
  let belumLunasCount = 0;

  const classMap = new Map<string, ClassSummary>();

  for (const row of arrears) {
    const initial = Number(row.initial_amount) || 0;
    const paid = Number(row.total_paid) || 0;
    const remaining = Number(row.remaining_amount) || 0;

    totalInitial += initial;
    totalPaid += paid;
    totalRemaining += remaining;

    const status = getArrearStatus(initial, paid, remaining);
    if (status === 'Lunas') lunasCount += 1;
    else if (status === 'Cicilan') cicilanCount += 1;
    else belumLunasCount += 1;

    const cls = row.students?.classes;
    const classKey = cls ? String(cls.id) : 'none';
    const classLabel = cls ? `${cls.class_name} - ${cls.major}` : 'Tanpa Kelas';

    const existing = classMap.get(classKey) || {
      classKey,
      classLabel,
      studentCount: 0,
      initialTotal: 0,
      paidTotal: 0,
      remainingTotal: 0,
    };

    existing.studentCount += 1;
    existing.initialTotal += initial;
    existing.paidTotal += paid;
    existing.remainingTotal += remaining;
    classMap.set(classKey, existing);
  }

  const totalStudents = arrears.length;
  const nominalPaidPercent = totalInitial === 0 ? 0 : Math.min(100, Math.round((totalPaid / totalInitial) * 100));
  const lunasPercent = totalStudents === 0 ? 0 : Math.round((lunasCount / totalStudents) * 100);
  const cicilanPercent = totalStudents === 0 ? 0 : Math.round((cicilanCount / totalStudents) * 100);
  const belumLunasPercent = totalStudents === 0 ? 0 : Math.round((belumLunasCount / totalStudents) * 100);

  const classSummaries = Array.from(classMap.values()).sort((a, b) =>
    a.classLabel.localeCompare(b.classLabel)
  );

  return (
    <div className="space-y-6 md:space-y-8 max-w-[100vw] overflow-hidden px-1 sm:px-0">
      {/* Header Section */}
      <div className="mb-4 pt-2">
        <h1 className="text-3xl font-extrabold text-gray-900 mb-2">Dashboard Kasir</h1>
        <p className="text-gray-500 font-medium">
          Ringkasan tunggakan siswa dan administrasi keuangan SMK Ekonomika.
        </p>
      </div>

      {/* Top Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-center">
          <p className="text-gray-500 font-medium mb-3">Total Data Siswa</p>
          <h3 className="text-3xl font-extrabold text-gray-900 mb-2">{totalStudents}</h3>
          <p className="text-gray-400 text-sm">Siswa tercatat memiliki tunggakan</p>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-center">
          <p className="text-gray-500 font-medium mb-3">Total Tunggakan Awal</p>
          <h3 className="text-2xl sm:text-3xl font-extrabold text-primary mb-2">
            {formatRupiah(totalInitial)}
          </h3>
          <p className="text-gray-400 text-sm">Akumulasi nominal awal</p>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-center">
          <p className="text-gray-500 font-medium mb-3">Total Terbayar</p>
          <h3 className="text-2xl sm:text-3xl font-extrabold text-[#16a34a] mb-2">
            {formatRupiah(totalPaid)}
          </h3>
          <p className="text-gray-400 text-sm">{nominalPaidPercent}% dari total tunggakan</p>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-center">
          <p className="text-gray-500 font-medium mb-3">Sisa Tunggakan</p>
          <h3 className="text-2xl sm:text-3xl font-extrabold text-[#dc2626] mb-2">
            {formatRupiah(totalRemaining)}
          </h3>
          <p className="text-gray-400 text-sm">Nominal yang belum dilunasi</p>
        </div>
      </div>

      {/* Progress Section */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-lg font-bold text-gray-900">Progress Pelunasan Tunggakan</h2>
        <p className="text-sm text-gray-500 mb-6 mt-1">
          Persentase pelunasan nominal dan distribusi status pembayaran siswa.
        </p>

        <div className="space-y-5">
          <div>
            <div className="flex justify-between text-sm font-medium mb-2">
              <span className="text-gray-700">Pelunasan Nominal ({formatRupiah(totalPaid)} / {formatRupiah(totalInitial)})</span>
              <span className="text-gray-900 font-bold">{nominalPaidPercent}%</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-3">
              <div className="bg-primary h-3 rounded-full transition-all" style={{ width: `${nominalPaidPercent}%` }} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
            <div>
              <div className="flex justify-between text-sm font-medium mb-2">
                <span className="text-gray-700">Lunas ({lunasCount} siswa)</span>
                <span className="text-[#16a34a] font-bold">{lunasPercent}%</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2.5">
                <div className="bg-[#16a34a] h-2.5 rounded-full" style={{ width: `${lunasPercent}%` }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-sm font-medium mb-2">
                <span className="text-gray-700">Cicilan ({cicilanCount} siswa)</span>
                <span className="text-amber-600 font-bold">{cicilanPercent}%</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2.5">
                <div className="bg-amber-500 h-2.5 rounded-full" style={{ width: `${cicilanPercent}%` }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-sm font-medium mb-2">
                <span className="text-gray-700">Belum Lunas ({belumLunasCount} siswa)</span>
                <span className="text-[#dc2626] font-bold">{belumLunasPercent}%</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2.5">
                <div className="bg-[#dc2626] h-2.5 rounded-full" style={{ width: `${belumLunasPercent}%` }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Table Recap per Class & Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Rekapitulasi per Kelas</h2>
              <p className="text-sm text-gray-500 mt-0.5">Ringkasan nominal tunggakan berdasarkan kelas.</p>
            </div>
            <Link
              href="/kasir/arrears"
              className="text-sm font-semibold text-primary hover:text-primary-dark transition-colors"
            >
              Kelola Data →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="px-5 py-3.5 font-semibold text-xs text-gray-600 uppercase">Kelas / Jurusan</th>
                  <th className="px-5 py-3.5 font-semibold text-xs text-gray-600 uppercase text-center">Siswa</th>
                  <th className="px-5 py-3.5 font-semibold text-xs text-gray-600 uppercase">Tunggakan Awal</th>
                  <th className="px-5 py-3.5 font-semibold text-xs text-gray-600 uppercase">Terbayar</th>
                  <th className="px-5 py-3.5 font-semibold text-xs text-gray-600 uppercase">Sisa</th>
                  <th className="px-5 py-3.5 font-semibold text-xs text-gray-600 uppercase text-right">% Lunas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {classSummaries.length > 0 ? (
                  classSummaries.map((item) => {
                    const pct =
                      item.initialTotal === 0
                        ? 0
                        : Math.min(100, Math.round((item.paidTotal / item.initialTotal) * 100));
                    return (
                      <tr key={item.classKey} className="hover:bg-gray-50/80 transition-colors">
                        <td className="px-5 py-3.5 text-sm font-bold text-gray-900">{item.classLabel}</td>
                        <td className="px-5 py-3.5 text-sm text-gray-700 text-center">{item.studentCount}</td>
                        <td className="px-5 py-3.5 text-sm text-gray-700">{formatRupiah(item.initialTotal)}</td>
                        <td className="px-5 py-3.5 text-sm font-semibold text-green-700">
                          {formatRupiah(item.paidTotal)}
                        </td>
                        <td className="px-5 py-3.5 text-sm font-semibold text-red-700">
                          {formatRupiah(item.remainingTotal)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-800">
                            {pct}%
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-gray-500 text-sm">
                      Belum ada data tunggakan siswa yang tercatat.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Payments */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
          <div className="px-6 py-5 border-b border-gray-100">
            <h2 className="text-lg font-bold text-gray-900">Aktivitas Pembayaran Terbaru</h2>
            <p className="text-sm text-gray-500 mt-0.5">Sinkron langsung antara Kasir & TU.</p>
          </div>
          <div className="p-6 flex-1 space-y-4">
            {recentPayments.length > 0 ? (
              recentPayments.map((pay) => (
                <div key={pay.id} className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/60 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-gray-900">
                        {pay.students?.name || 'Siswa'}
                      </p>
                      <p className="text-xs text-gray-500">{pay.students?.nisn || '-'}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                        pay.recorded_by_role === 'tu'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-purple-100 text-purple-800'
                      }`}
                    >
                      {pay.recorded_by_role}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="font-bold text-green-700">
                      {pay.amount_paid >= 0 ? `+${formatRupiah(pay.amount_paid)}` : formatRupiah(pay.amount_paid)}
                    </span>
                    <span className="text-gray-600">
                      Sisa: <strong className="text-gray-900">{formatRupiah(pay.new_remaining)}</strong>
                    </span>
                  </div>
                  {pay.note && <p className="text-xs text-gray-500 italic">{pay.note}</p>}
                  <p className="text-[11px] text-gray-400">
                    {new Date(pay.created_at).toLocaleString('id-ID')}
                  </p>
                </div>
              ))
            ) : (
              <div className="text-center text-gray-500 text-sm py-8">
                Belum ada riwayat pembaruan pembayaran.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Menu Cepat */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-6">Menu Cepat</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Link
            href="/kasir/arrears"
            className="p-6 rounded-xl border border-gray-200 hover:border-[#5c2b90] hover:shadow-md transition-all group"
          >
            <h3 className="font-bold text-gray-900 group-hover:text-[#5c2b90] transition-colors mb-2">
              Kelola Data Tunggakan
            </h3>
            <p className="text-sm text-gray-500">
              Tambah, edit, hapus, download template, dan import data tunggakan siswa dari Excel.
            </p>
          </Link>

          <Link
            href="/kasir/profile"
            className="p-6 rounded-xl border border-gray-200 hover:border-[#5c2b90] hover:shadow-md transition-all group"
          >
            <h3 className="font-bold text-gray-900 group-hover:text-[#5c2b90] transition-colors mb-2">
              Edit Profil & Keamanan
            </h3>
            <p className="text-sm text-gray-500">
              Perbarui nama, email login Kasir, serta password akun Anda.
            </p>
          </Link>
        </div>
      </div>
    </div>
  );
}
