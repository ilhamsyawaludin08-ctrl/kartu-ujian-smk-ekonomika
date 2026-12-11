'use server';

import { requireRole } from '@/lib/auth';
import { parseRupiahInput } from '@/lib/format';
import { revalidatePath } from 'next/cache';
import type {
  ArrearPaymentRecord,
  ArrearWithStudent,
  FinanceClassOption,
} from '@/types/finance';

export async function getTuFinanceData() {
  const auth = await requireRole('tu');
  if (!auth.authorized) {
    return { success: false as const, error: auth.error };
  }

  const { supabase } = auth;

  const [arrearsRes, classesRes] = await Promise.all([
    supabase
      .from('student_arrears')
      .select('*, students(id, nisn, name, class_id, classes(id, grade, major, class_name))')
      .order('updated_at', { ascending: false })
      .limit(5000),
    supabase
      .from('classes')
      .select('id, grade, major, class_name')
      .order('class_name', { ascending: true }),
  ]);

  if (arrearsRes.error) {
    return { success: false as const, error: arrearsRes.error.message };
  }
  if (classesRes.error) {
    return { success: false as const, error: classesRes.error.message };
  }

  return {
    success: true as const,
    arrears: (arrearsRes.data || []) as unknown as ArrearWithStudent[],
    classes: (classesRes.data || []) as FinanceClassOption[],
  };
}

export async function getTuArrearPayments(arrearId: number) {
  const auth = await requireRole('tu');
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

export async function updateTuArrearNominal(
  id: number,
  input: {
    mode: 'payment' | 'remaining';
    amount: number;
    note?: string;
  }
) {
  const auth = await requireRole('tu');
  if (!auth.authorized) {
    return { success: false as const, error: auth.error };
  }

  const { supabase, user } = auth;
  const parsedAmount = parseRupiahInput(input.amount);
  if (parsedAmount === null) {
    return { success: false as const, error: 'Nominal tidak valid.' };
  }

  const { data: current, error: fetchErr } = await supabase
    .from('student_arrears')
    .select('id, student_id, initial_amount, total_paid, remaining_amount')
    .eq('id', id)
    .single();

  if (fetchErr || !current) {
    return { success: false as const, error: 'Data tunggakan tidak ditemukan.' };
  }

  let newRemaining = current.remaining_amount;
  if (input.mode === 'payment') {
    if (parsedAmount <= 0) {
      return { success: false as const, error: 'Nominal pembayaran harus lebih dari Rp0.' };
    }
    if (parsedAmount > current.remaining_amount) {
      return {
        success: false as const,
        error: 'Nominal pembayaran tidak boleh melebihi sisa tunggakan.',
      };
    }
    newRemaining = current.remaining_amount - parsedAmount;
  } else {
    if (parsedAmount > current.initial_amount) {
      return {
        success: false as const,
        error: 'Sisa tunggakan tidak boleh melebihi nominal tunggakan awal.',
      };
    }
    newRemaining = parsedAmount;
  }

  const newTotalPaid = current.initial_amount - newRemaining;
  const delta = current.remaining_amount - newRemaining;

  const { error: updErr } = await supabase
    .from('student_arrears')
    .update({
      total_paid: newTotalPaid,
      remaining_amount: newRemaining,
      updated_by: user.id,
    })
    .eq('id', id);

  if (updErr) {
    return { success: false as const, error: updErr.message };
  }

  if (delta !== 0) {
    await supabase.from('student_arrear_payments').insert({
      arrear_id: current.id,
      student_id: current.student_id,
      amount_paid: delta,
      previous_remaining: current.remaining_amount,
      new_remaining: newRemaining,
      note:
        input.note?.trim() ||
        (input.mode === 'payment'
          ? 'Pembayaran dicatat oleh TU'
          : 'Pembaruan sisa tunggakan oleh TU'),
      recorded_by: user.id,
      recorded_by_role: 'tu',
    });
  }

  revalidatePath('/dashboard/finance');
  revalidatePath('/kasir');
  revalidatePath('/kasir/arrears');
  return { success: true as const };
}
