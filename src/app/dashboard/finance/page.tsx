import { getTuFinanceData } from './actions';
import FinanceTable from '@/components/dashboard/finance/FinanceTable';
import { AlertCircle } from 'lucide-react';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function TuFinancePage() {
  const res = await getTuFinanceData();

  if (!res.success) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-2xl flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
        <div className="text-red-800">
          <h3 className="font-bold">Gagal memuat data administrasi keuangan</h3>
          <p className="text-sm mt-1">{res.error}</p>
        </div>
      </div>
    );
  }

  return <FinanceTable arrears={res.arrears} classes={res.classes} />;
}
