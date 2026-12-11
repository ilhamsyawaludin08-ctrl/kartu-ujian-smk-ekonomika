import * as XLSX from 'xlsx';

/**
 * Generate and download a structured Excel template for student arrears import.
 * Uses 'xlsx' so it runs cleanly in client components.
 */
export function downloadArrearTemplateExcel() {
  const headers = ['NISN', 'Nama Siswa', 'Kelas / Jurusan', 'Nominal Tunggakan', 'Catatan'];
  const wsData = XLSX.utils.aoa_to_sheet([headers]);
  wsData['!cols'] = [
    { wch: 18 },
    { wch: 30 },
    { wch: 36 },
    { wch: 22 },
    { wch: 32 },
  ];

  const guideRows = [
    ['PANDUAN PENGISIAN TEMPLATE IMPORT TUNGGAKAN SISWA — SMK EKONOMIKA'],
    [],
    ['Nama Kolom', 'Wajib', 'Aturan & Format Pengisian'],
    ['NISN', 'Wajib', 'Harus sesuai NISN siswa yang sudah terdaftar di Data Siswa (tidak boleh duplikat).'],
    ['Nama Siswa', 'Opsional', 'Sebagai referensi visual saat mengisi Excel. Sistem mencocokkan siswa otomatis berdasarkan NISN.'],
    ['Kelas / Jurusan', 'Opsional', 'Contoh: X DKV - Desain Komunikasi Visual. Sistem otomatis menarik data kelas resmi dari Data Siswa.'],
    ['Nominal Tunggakan', 'Wajib', 'Isi nominal angka bulat tanpa titik/koma atau boleh memakai format Rupiah (contoh: 5000000).'],
    ['Catatan', 'Opsional', 'Keterangan tambahan tunggakan (misal: Tunggakan SPP Semester Ganjil).'],
  ];
  const wsGuide = XLSX.utils.aoa_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 22 }, { wch: 12 }, { wch: 78 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsData, 'Data Tunggakan');
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan Pengisian');
  XLSX.writeFile(wb, 'Template_Tunggakan_SMK_Ekonomika.xlsx');
}
