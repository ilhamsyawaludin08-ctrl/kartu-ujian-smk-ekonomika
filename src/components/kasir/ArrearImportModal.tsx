'use client';

import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  X,
  Upload,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  Loader2,
  Download,
} from 'lucide-react';
import { bulkImportArrears } from '@/app/kasir/arrears/actions';
import { downloadArrearTemplateExcel } from '@/lib/arrearTemplate';
import { formatRupiah, parseRupiahInput } from '@/lib/format';
import type { FinanceStudentOption } from '@/types/finance';

interface ArrearImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  students: FinanceStudentOption[];
  existingStudentIds: number[];
}

type ValidationStatus =
  | 'valid_new'
  | 'duplicate_db'
  | 'duplicate_file'
  | 'not_found'
  | 'invalid_amount';

interface ValidatedPreviewRow {
  rowNumber: number;
  nisn: string;
  studentName: string;
  classLabel: string;
  rawAmount: unknown;
  parsedAmount: number | null;
  notes: string;
  status: ValidationStatus;
}

export default function ArrearImportModal({
  isOpen,
  onClose,
  students,
  existingStudentIds,
}: ArrearImportModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [fullData, setFullData] = useState<Record<string, unknown>[]>([]);
  const [mappings, setMappings] = useState<Record<string, string>>({});
  const [duplicateStrategy, setDuplicateStrategy] = useState<'skip' | 'update'>('skip');
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const dbFields = [
    { value: 'nisn', label: 'NISN (Wajib)' },
    { value: 'initial_amount', label: 'Nominal Tunggakan (Wajib)' },
    { value: 'notes', label: 'Catatan (Opsional)' },
    { value: 'ignore', label: 'Abaikan (Otomatis dari DB / Tidak Dipakai)' },
  ];

  const studentByNisn = useMemo(() => {
    const map = new Map<string, FinanceStudentOption>();
    for (const s of students) {
      map.set(s.nisn.trim(), s);
    }
    return map;
  }, [students]);

  const existingSet = useMemo(() => new Set(existingStudentIds), [existingStudentIds]);

  const validatedRows = useMemo<ValidatedPreviewRow[]>(() => {
    if (fullData.length === 0) return [];

    const nisnHeader = Object.keys(mappings).find((h) => mappings[h] === 'nisn');
    const amountHeader = Object.keys(mappings).find((h) => mappings[h] === 'initial_amount');
    const notesHeader = Object.keys(mappings).find((h) => mappings[h] === 'notes');

    const seenNisn = new Set<string>();

    return fullData.map((row, idx) => {
      const nisn = nisnHeader ? String(row[nisnHeader] ?? '').trim() : '';
      const rawAmount = amountHeader ? row[amountHeader] : undefined;
      const parsedAmount = parseRupiahInput(rawAmount);
      const notes = notesHeader ? String(row[notesHeader] ?? '').trim() : '';

      const student = nisn ? studentByNisn.get(nisn) : undefined;
      const classLabel = student?.classes
        ? `${student.classes.class_name} - ${student.classes.major}`
        : '-';

      let status: ValidationStatus = 'valid_new';
      if (!nisn || parsedAmount === null) {
        status = 'invalid_amount';
      } else if (seenNisn.has(nisn)) {
        status = 'duplicate_file';
      } else if (!student) {
        status = 'not_found';
      } else if (existingSet.has(student.id)) {
        status = 'duplicate_db';
      }

      if (nisn) seenNisn.add(nisn);

      return {
        rowNumber: idx + 2,
        nisn: nisn || '-',
        studentName: student?.name || '-',
        classLabel,
        rawAmount,
        parsedAmount,
        notes,
        status,
      };
    });
  }, [fullData, mappings, studentByNisn, existingSet]);

  const stats = useMemo(() => {
    let validNew = 0;
    let duplicateDb = 0;
    let duplicateFile = 0;
    let notFound = 0;
    let invalid = 0;

    for (const r of validatedRows) {
      if (r.status === 'valid_new') validNew += 1;
      else if (r.status === 'duplicate_db') duplicateDb += 1;
      else if (r.status === 'duplicate_file') duplicateFile += 1;
      else if (r.status === 'not_found') notFound += 1;
      else invalid += 1;
    }
    return { validNew, duplicateDb, duplicateFile, notFound, invalid };
  }, [validatedRows]);

  if (!isOpen) return null;

  const resetState = () => {
    setFile(null);
    setHeaders([]);
    setFullData([]);
    setMappings({});
    setImportError(null);
  };

  const handleClose = () => {
    if (isImporting) return;
    resetState();
    onClose();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (!uploadedFile) return;
    setFile(uploadedFile);
    setImportError(null);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const rawRows = XLSX.utils.sheet_to_json(ws, { header: 1 }) as unknown[][];

        if (rawRows.length > 0) {
          const fileHeaders = (rawRows[0] || [])
            .map((h) => String(h ?? '').trim())
            .filter(Boolean);
          setHeaders(fileHeaders);

          const autoMappings: Record<string, string> = {};
          fileHeaders.forEach((h) => {
            const lower = h.toLowerCase().trim();
            if (lower.includes('nisn')) {
              autoMappings[h] = 'nisn';
            } else if (
              lower.includes('nominal') ||
              lower.includes('tunggakan') ||
              lower.includes('jumlah') ||
              lower.includes('tagihan')
            ) {
              autoMappings[h] = 'initial_amount';
            } else if (lower.includes('catatan') || lower.includes('keterangan') || lower.includes('note')) {
              autoMappings[h] = 'notes';
            } else {
              autoMappings[h] = 'ignore';
            }
          });
          setMappings(autoMappings);

          const allData = XLSX.utils.sheet_to_json(ws) as Record<string, unknown>[];
          setFullData(allData);
        }
      } catch {
        setImportError('File Excel tidak dapat dibaca. Pastikan menggunakan format .xlsx, .xls, atau .csv yang valid.');
      }
    };
    reader.readAsBinaryString(uploadedFile);
  };

  const hasRequiredMappings =
    Object.values(mappings).includes('nisn') &&
    Object.values(mappings).includes('initial_amount');

  const canImport =
    Boolean(file) &&
    hasRequiredMappings &&
    (stats.validNew > 0 || (duplicateStrategy === 'update' && stats.duplicateDb > 0));

  const handleImport = async () => {
    if (!canImport) return;
    setIsImporting(true);
    setImportError(null);

    const nisnHeader = Object.keys(mappings).find((h) => mappings[h] === 'nisn');
    const amountHeader = Object.keys(mappings).find((h) => mappings[h] === 'initial_amount');
    const notesHeader = Object.keys(mappings).find((h) => mappings[h] === 'notes');

    const payload = fullData.map((row) => ({
      nisn: nisnHeader ? String(row[nisnHeader] ?? '').trim() : '',
      initial_amount: amountHeader ? (parseRupiahInput(row[amountHeader]) ?? -1) : -1,
      notes: notesHeader ? String(row[notesHeader] ?? '').trim() : '',
    }));

    const res = await bulkImportArrears(JSON.parse(JSON.stringify(payload)), duplicateStrategy);
    setIsImporting(false);

    if (res.success && res.summary) {
      const s = res.summary;
      alert(
        `Import selesai!\n• Ditambahkan: ${s.inserted}\n• Diperbarui: ${s.updated}\n• Dilewati (sudah ada): ${s.skippedExisting}\n• Duplikat di file: ${s.skippedDuplicateInFile}\n• NISN tidak terdaftar: ${s.notFoundCount}\n• Nominal tidak valid: ${s.invalidCount}`
      );
      resetState();
      onClose();
    } else {
      setImportError(res.error || 'Terjadi kesalahan saat mengimport data.');
    }
  };

  const renderBadge = (status: ValidationStatus) => {
    switch (status) {
      case 'valid_new':
        return (
          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-800">
            Valid
          </span>
        );
      case 'duplicate_db':
        return (
          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
            Sudah Ada di DB
          </span>
        );
      case 'duplicate_file':
        return (
          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-orange-100 text-orange-800">
            Duplikat di Excel
          </span>
        );
      case 'not_found':
        return (
          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800">
            NISN Tidak Terdaftar
          </span>
        );
      default:
        return (
          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800">
            Data Tidak Valid
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-4xl shadow-xl flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50 rounded-t-2xl">
          <div>
            <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-green-600" />
              Import Data Tunggakan Siswa
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Data otomatis dihubungkan dengan Data Siswa & Kelas berdasarkan NISN tanpa duplikasi.
            </p>
          </div>
          <button
            onClick={handleClose}
            disabled={isImporting}
            className="text-gray-400 hover:bg-gray-200 p-2 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {importError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
              {importError}
            </div>
          )}

          {/* Download Template Guide */}
          <div className="bg-purple-50/60 border border-purple-100 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-semibold text-gray-900 text-sm">Gunakan Template Excel Resmi</h3>
              <p className="text-xs text-gray-600 mt-0.5">
                Kolom wajib: <strong>NISN</strong> & <strong>Nominal Tunggakan</strong>. Nama & Kelas otomatis ditarik dari Data Siswa.
              </p>
            </div>
            <button
              type="button"
              onClick={downloadArrearTemplateExcel}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-white border border-purple-200 hover:bg-purple-100 text-primary rounded-xl text-sm font-semibold transition-colors shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download Template
            </button>
          </div>

          {!file ? (
            <div className="border-2 border-dashed border-gray-300 rounded-2xl p-12 text-center hover:bg-gray-50 transition-colors">
              <input
                type="file"
                accept=".xlsx, .xls, .csv"
                id="arrear-excel-upload"
                className="hidden"
                onChange={handleFileUpload}
              />
              <label htmlFor="arrear-excel-upload" className="cursor-pointer flex flex-col items-center">
                <div className="bg-primary/10 p-4 rounded-full mb-4">
                  <Upload className="w-8 h-8 text-primary" />
                </div>
                <span className="font-semibold text-gray-800 text-lg">Pilih File Excel</span>
                <span className="text-sm text-gray-500 mt-1">Mendukung .xlsx, .xls, atau .csv</span>
              </label>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Mapping Section */}
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-600" />
                    <h3 className="font-bold text-sm">Mapping Kolom ({file.name})</h3>
                  </div>
                  <button
                    type="button"
                    onClick={resetState}
                    className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                  >
                    Ganti File
                  </button>
                </div>
                <div className="p-4 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {headers.map((header) => (
                      <div
                        key={header}
                        className="flex items-center justify-between p-3 border border-gray-100 rounded-lg bg-gray-50/50 gap-3"
                      >
                        <span className="font-medium text-sm text-gray-700 truncate w-1/2" title={header}>
                          {header}
                        </span>
                        <select
                          className="w-1/2 px-2 py-1.5 text-sm border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-primary bg-white"
                          value={mappings[header] || 'ignore'}
                          onChange={(e) =>
                            setMappings((prev) => ({ ...prev, [header]: e.target.value }))
                          }
                        >
                          {dbFields.map((f) => (
                            <option key={f.value} value={f.value}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>

                  {!hasRequiredMappings && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2.5 text-sm text-red-800">
                      <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
                      <p>Pastikan kolom <strong>NISN</strong> dan <strong>Nominal Tunggakan</strong> sudah di-mapping.</p>
                    </div>
                  )}

                  {/* Duplicate Strategy */}
                  <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-gray-800">
                      Jika NISN sudah memiliki tunggakan di database:
                    </span>
                    <div className="flex items-center gap-4 text-sm">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="duplicateStrategy"
                          checked={duplicateStrategy === 'skip'}
                          onChange={() => setDuplicateStrategy('skip')}
                        />
                        <span>Lewati (Skip)</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="duplicateStrategy"
                          checked={duplicateStrategy === 'update'}
                          onChange={() => setDuplicateStrategy('update')}
                        />
                        <span>Perbarui Nominal</span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              {/* Summary Badges */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
                <div className="p-3 rounded-xl bg-green-50 border border-green-200">
                  <p className="text-lg font-extrabold text-green-800">{stats.validNew}</p>
                  <p className="text-xs text-green-700 font-medium">Valid (Baru)</p>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <p className="text-lg font-extrabold text-amber-800">{stats.duplicateDb}</p>
                  <p className="text-xs text-amber-700 font-medium">Sudah Ada di DB</p>
                </div>
                <div className="p-3 rounded-xl bg-orange-50 border border-orange-200">
                  <p className="text-lg font-extrabold text-orange-800">{stats.duplicateFile}</p>
                  <p className="text-xs text-orange-700 font-medium">Duplikat di File</p>
                </div>
                <div className="p-3 rounded-xl bg-red-50 border border-red-200">
                  <p className="text-lg font-extrabold text-red-800">{stats.notFound}</p>
                  <p className="text-xs text-red-700 font-medium">NISN Tidak Ada</p>
                </div>
                <div className="p-3 rounded-xl bg-red-50 border border-red-200">
                  <p className="text-lg font-extrabold text-red-800">{stats.invalid}</p>
                  <p className="text-xs text-red-700 font-medium">Tidak Valid</p>
                </div>
              </div>

              {/* Validation Preview Table */}
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex justify-between items-center">
                  <h3 className="font-bold text-sm">
                    Preview & Validasi Data ({validatedRows.length} baris)
                  </h3>
                  <span className="text-xs text-gray-500">Menampilkan maksimal 25 baris pertama</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-4 py-2 font-semibold text-gray-700">Baris</th>
                        <th className="px-4 py-2 font-semibold text-gray-700">NISN</th>
                        <th className="px-4 py-2 font-semibold text-gray-700">Nama Siswa (DB)</th>
                        <th className="px-4 py-2 font-semibold text-gray-700">Kelas / Jurusan</th>
                        <th className="px-4 py-2 font-semibold text-gray-700">Nominal</th>
                        <th className="px-4 py-2 font-semibold text-gray-700">Status Validasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {validatedRows.slice(0, 25).map((r) => (
                        <tr key={`${r.rowNumber}-${r.nisn}`} className="hover:bg-gray-50">
                          <td className="px-4 py-2 text-gray-500">{r.rowNumber}</td>
                          <td className="px-4 py-2 font-medium text-gray-800">{r.nisn}</td>
                          <td className="px-4 py-2 font-semibold text-gray-900">{r.studentName}</td>
                          <td className="px-4 py-2 text-gray-600">{r.classLabel}</td>
                          <td className="px-4 py-2 font-semibold text-gray-800">
                            {r.parsedAmount !== null ? formatRupiah(r.parsedAmount) : String(r.rawAmount ?? '-')}
                          </td>
                          <td className="px-4 py-2">{renderBadge(r.status)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-100 flex flex-col sm:flex-row sm:justify-end gap-3 bg-gray-50/50 rounded-b-2xl">
          <button
            onClick={handleClose}
            disabled={isImporting}
            className="w-full sm:w-auto px-5 py-2.5 text-gray-600 hover:bg-gray-200 rounded-xl transition-colors font-medium text-sm text-center disabled:opacity-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            disabled={!canImport || isImporting}
            onClick={handleImport}
            className="w-full sm:w-auto px-6 py-2.5 bg-primary hover:bg-primary-dark text-white rounded-xl font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {isImporting && <Loader2 className="w-4 h-4 animate-spin" />}
            {isImporting ? 'Memproses Import...' : 'Mulai Import'}
          </button>
        </div>
      </div>
    </div>
  );
}
