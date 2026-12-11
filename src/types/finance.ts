export interface FinanceClassOption {
  id: number;
  grade: string;
  major: string;
  class_name: string;
}

export interface FinanceStudentOption {
  id: number;
  nisn: string;
  name: string;
  class_id: number;
  classes: FinanceClassOption | null;
}

export interface ArrearWithStudent {
  id: number;
  student_id: number;
  initial_amount: number;
  total_paid: number;
  remaining_amount: number;
  notes: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  students: FinanceStudentOption | null;
}

export interface ArrearPaymentRecord {
  id: number;
  arrear_id: number;
  student_id: number;
  amount_paid: number;
  previous_remaining: number;
  new_remaining: number;
  note: string | null;
  recorded_by: string | null;
  recorded_by_role: 'kasir' | 'tu';
  created_at: string;
}
