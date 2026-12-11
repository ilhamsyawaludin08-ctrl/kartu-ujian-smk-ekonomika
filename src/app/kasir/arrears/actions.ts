'use server';

import { requireRole } from '@/lib/auth';
import { parseRupiahInput } from '@/lib/format';
import { revalidatePath } from 'next/cache';
import type {
  ArrearPaymentRecord,
  ArrearWithStudent,
  FinanceClassOption,
  FinanceStudentOption,
} from '@/types/finance';

export async function getKasirArrearsData() {
  const auth = await requireRole('kasir');
  if (!auth.authorized) {
    return { success: false as const, error: auth.error };
  }

  const { supabase } = auth;

  const [arrearsRes, studentsRes, classesRes] = await Promise.all([
    supabase
      .from('student_arrears')
      .select('*, students(id, nisn, name, class_id, classes(id, grade, major, class_name))')
      .order('updated_at', { ascending: false })
      .limit(5000),
    supabase
      .from('students')
      .select('id, nisn, name, class_id, classes(id, grade, major, class_name)')
      .order('name', { ascending: true })
      .limit(5000),
    supabase
      .from('classes')
      .select('id, grade, major, class_name')
      .order('class_name', { ascending: true }),
  ]);

  if (arrearsRes.error) {
    return { success: false as const, error: arrearsRes.error.message };
  }
  if (studentsRes.error) {
    return { success: false as const, error: studentsRes.error.message };
  }
  if (classesRes.error) {
    return { success: false as const, error: classesRes.error.message };
  }

  return {
    success: true as const,
    arrears: (arrearsRes.data || []) as unknown as ArrearWithStudent[],
    students: (studentsRes.data || []) as unknown as FinanceStudentOption[],
    classes: (classesRes.data || []) as FinanceClassOption[],
  };
}

export async function getKasirArrearPayments(arrearId: number) {
  const auth = await requireRole('kasir');
  if (!auth.authorized) {
    return { success: false as const, error: auth.error };
  }

  const { data, error } = await auth.supabase
    .from('student_arrear_payments')
    .select('*')
    .eq('arrear_id', arrearId)
    .order('created_at', { ascending: false });

  if (error) {
    return { success: false as const, error: error.message };
  }

  return {
    success: true as const,
    data: (data || []) as ArrearPaymentRecord[],
  };
}

export async function createArrear(input: {
  student_id: number;
  initial_amount: number;
  notes?: string;
}) {
  const auth = await requireRole('kasir');
  if (!auth.authorized) {
    return { success: false as const, error: auth.error };
  }

  const { supabase, user } = auth;
  const studentId = Number(input.student_id);
  const initialAmount = parseRupiahInput(input.initial_amount);

  if (!Number.isInteger(studentId) || studentId <= 0) {
    return { success: false as const, error: 'Siswa wajib dipilih.' };
  }
  if (initialAmount === null) {
    return { success: false as const, error: 'Nominal tunggakan tidak valid.' };
  }

  // Pastikan siswa benar-benar ada di master students
  const { data: studentExists, error: studentErr } = await supabase
    .from('students')
    .select('id')
    .eq('id', studentId)
    .maybeSingle();

  if (studentErr || !studentExists) {
    return { success: false as const, error: 'Data siswa tidak ditemukan.' };
  }

  // Cegah duplikasi siswa
  const { data: existingArrear } = await supabase
    .from('student_arrears')
    .select('id')
    .eq('student_id', studentId)
    .maybeSingle();

  if (existingArrear) {
    return {
      success: false as const,
      error: 'Siswa ini sudah memiliki data tunggakan. Silakan edit data yang ada.',
    };
  }

  const { error } = await supabase.from('student_arrears').insert({
    student_id: studentId,
    initial_amount: initialAmount,
    total_paid: 0,
    remaining_amount: initialAmount,
    notes: input.notes?.trim() || null,
    updated_by: user.id,
  });

  if (error) {
    return { success: false as const, error: error.message };
  }

  revalidatePath('/kasir');
  revalidatePath('/kasir/arrears');
  revalidatePath('/dashboard/finance');
  return { success: true as const };
}

export async function updateArrear(
  id: number,
  input: {
    initial_amount: number;
    remaining_amount: number;
    notes?: string;
    payment_note?: string;
  }
) {
  const auth = await requireRole('kasir');
  if (!auth.authorized) {
    return { success: false as const, error: auth.error };
  }

  const { supabase, user } = auth;
  const initialAmount = parseRupiahInput(input.initial_amount);
  const remainingAmount = parseRupiahInput(input.remaining_amount);

  if (initialAmount === null || remainingAmount === null) {
    return { success: false as const, error: 'Nominal tunggakan tidak valid.' };
  }

  if (remainingAmount > initialAmount) {
    return {
      success: false as const,
      error: 'Sisa tunggakan tidak boleh melebihi nominal tunggakan awal.',
    };
  }

  const totalPaid = initialAmount - remainingAmount;

  const { data: prev, error: fetchErr } = await supabase
    .from('student_arrears')
    .select('id, student_id, initial_amount, total_paid, remaining_amount')
    .eq('id', id)
    .single();

  if (fetchErr || !prev) {
    return { success: false as const, error: 'Data tunggakan tidak ditemukan.' };
  }

  const { error: updateErr } = await supabase
    .from('student_arrears')
    .update({
      initial_amount: initialAmount,
      total_paid: totalPaid,
      remaining_amount: remainingAmount,
      notes: input.notes?.trim() || null,
      updated_by: user.id,
    })
    .eq('id', id);

  if (updateErr) {
    return { success: false as const, error: updateErr.message };
  }

  const delta = prev.remaining_amount - remainingAmount;
  if (delta !== 0 || totalPaid !== prev.total_paid) {
    await supabase.from('student_arrear_payments').insert({
      arrear_id: prev.id,
      student_id: prev.student_id,
      amount_paid: delta,
      previous_remaining: prev.remaining_amount,
      new_remaining: remainingAmount,
      note: input.payment_note?.trim() || input.notes?.trim() || 'Pembaruan tunggakan oleh Kasir',
      recorded_by: user.id,
      recorded_by_role: 'kasir',
    });
  }

  revalidatePath('/kasir');
  revalidatePath('/kasir/arrears');
  revalidatePath('/dashboard/finance');
  return { success: true as const };
}

export async function deleteArrear(id: number) {
  const auth = await requireRole('kasir');
  if (!auth.authorized) {
    return { success: false as const, error: auth.error };
  }

  const { error } = await auth.supabase
    .from('student_arrears')
    .delete()
    .eq('id', id);

  if (error) {
    return { success: false as const, error: error.message };
  }

  revalidatePath('/kasir');
  revalidatePath('/kasir/arrears');
  revalidatePath('/dashboard/finance');
  return { success: true as const };
}

export async function bulkImportArrears(
  rows: Array<{ nisn: string; initial_amount: number; notes?: string }>,
  duplicateStrategy: 'skip' | 'update' = 'skip'
) {
  const auth = await requireRole('kasir');
  if (!auth.authorized) {
    return { success: false as const, error: auth.error };
  }

  const { supabase, user } = auth;

  if (!Array.isArray(rows) || rows.length === 0) {
    return { success: false as const, error: 'Tidak ada data yang valid untuk diimport.' };
  }

  const [studentsRes, arrearsRes] = await Promise.all([
    supabase.from('students').select('id, nisn').limit(5000),
    supabase.from('student_arrears').select('id, student_id, initial_amount, total_paid, remaining_amount').limit(5000),
  ]);

  if (studentsRes.error) return { success: false as const, error: studentsRes.error.message };
  if (arrearsRes.error) return { success: false as const, error: arrearsRes.error.message };

  const studentByNisn = new Map<string, number>();
  for (const s of studentsRes.data || []) {
    studentByNisn.set(String(s.nisn).trim(), s.id);
  }

  const existingByStudentId = new Map<
    number,
    { id: number; initial_amount: number; total_paid: number; remaining_amount: number }
  >();
  for (const a of arrearsRes.data || []) {
    existingByStudentId.set(a.student_id, a);
  }

  const seenNisns = new Set<string>();
  const toInsert: Array<{
    student_id: number;
    initial_amount: number;
    total_paid: number;
    remaining_amount: number;
    notes: string | null;
    updated_by: string;
  }> = [];
  const toUpdate: Array<{
    existing: { id: number; student_id: number; initial_amount: number; total_paid: number; remaining_amount: number };
    newInitial: number;
    notes: string | null;
  }> = [];

  let skippedDuplicateInFile = 0;
  let skippedExisting = 0;
  let notFoundCount = 0;
  let invalidCount = 0;

  for (const row of rows) {
    const nisn = String(row.nisn ?? '').trim();
    const amount = parseRupiahInput(row.initial_amount);

    if (!nisn || amount === null) {
      invalidCount += 1;
      continue;
    }

    if (seenNisns.has(nisn)) {
      skippedDuplicateInFile += 1;
      continue;
    }
    seenNisns.add(nisn);

    const studentId = studentByNisn.get(nisn);
    if (!studentId) {
      notFoundCount += 1;
      continue;
    }

    const existing = existingByStudentId.get(studentId);
    const notes = row.notes ? String(row.notes).trim() : null;

    if (existing) {
      if (duplicateStrategy === 'update') {
        toUpdate.push({
          existing: { ...existing, student_id: studentId },
          newInitial: amount,
          notes,
        });
      } else {
        skippedExisting += 1;
      }
      continue;
    }

    toInsert.push({
      student_id: studentId,
      initial_amount: amount,
      total_paid: 0,
      remaining_amount: amount,
      notes,
      updated_by: user.id,
    });
  }

  let inserted = 0;
  if (toInsert.length > 0) {
    const { error: insertErr } = await supabase.from('student_arrears').insert(toInsert);
    if (insertErr) {
      return { success: false as const, error: `Gagal mengimport data baru: ${insertErr.message}` };
    }
    inserted = toInsert.length;
  }

  let updated = 0;
  for (const item of toUpdate) {
    const { existing, newInitial, notes } = item;
    const newTotalPaid = Math.min(newInitial, existing.total_paid);
    const newRemaining = Math.max(0, newInitial - newTotalPaid);

    const { error: updErr } = await supabase
      .from('student_arrears')
      .update({
        initial_amount: newInitial,
        total_paid: newTotalPaid,
        remaining_amount: newRemaining,
        notes,
        updated_by: user.id,
      })
      .eq('id', existing.id);

    if (updErr) {
      return { success: false as const, error: `Gagal memperbarui data: ${updErr.message}` };
    }

    if (newRemaining !== existing.remaining_amount) {
      await supabase.from('student_arrear_payments').insert({
        arrear_id: existing.id,
        student_id: existing.student_id,
        amount_paid: existing.remaining_amount - newRemaining,
        previous_remaining: existing.remaining_amount,
        new_remaining: newRemaining,
        note: notes || 'Pembaruan via Import Excel Kasir',
        recorded_by: user.id,
        recorded_by_role: 'kasir',
      });
    }
    updated += 1;
  }

  revalidatePath('/kasir');
  revalidatePath('/kasir/arrears');
  revalidatePath('/dashboard/finance');

  return {
    success: true as const,
    summary: {
      inserted,
      updated,
      skippedExisting,
      skippedDuplicateInFile,
      notFoundCount,
      invalidCount,
    },
  };
}
