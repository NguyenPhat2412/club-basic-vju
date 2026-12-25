export type FinanceTransactionType = "INCOME" | "EXPENSE";

export type FinanceTransactionStatus = "PENDING" | "APPROVED" | "REJECTED";

export type FinanceCategory =
  | "MEMBERSHIP_FEE"
  | "EVENT_SPONSOR"
  | "EVENT_EXPENSE"
  | "EQUIPMENT"
  | "OTHER";

export const FINANCE_CATEGORY_LABELS: Record<string, string> = {
  MEMBERSHIP_FEE: "Quỹ thành viên",
  EVENT_SPONSOR: "Tài trợ sự kiện",
  EVENT_EXPENSE: "Chi phí sự kiện",
  EQUIPMENT: "Trang thiết bị",
  OTHER: "Khác",
};

export type ClubFinanceTransaction = {
  id: string;
  clubId: string;
  eventId?: string | null;
  eventTitle?: string | null;
  txType: FinanceTransactionType;
  category: string;
  title: string;
  amountVnd: number;
  occurredAt: string;
  status: FinanceTransactionStatus;
  note?: string | null;
  receiptUrl?: string | null;
  recordedBy: string;
  recordedByName?: string | null;
  approvedBy?: string | null;
  approvedByName?: string | null;
  createdAt: string;
  updatedAt: string;
  isCampaignContribution?: boolean;
  hasReceiptFile?: boolean;
  receiptFileName?: string | null;
  receiptFileUrl?: string | null;
};

export type FinanceReceiptUpload = {
  receiptStorageKey: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
};

export type ClubFinanceSummary = {
  totalIncomeVnd: number;
  totalExpenseVnd: number;
  balanceVnd: number;
  pendingCount: number;
  items: ClubFinanceTransaction[];
};

export type CreateFinanceTransactionInput = {
  txType: FinanceTransactionType;
  category: string;
  title: string;
  amountVnd: number;
  eventId?: string | null;
  occurredAt?: string | null;
  status?: FinanceTransactionStatus;
  note?: string | null;
  receiptUrl?: string | null;
  isCampaignContribution?: boolean;
  receiptStorageKey?: string | null;
  receiptFileName?: string | null;
  receiptContentType?: string | null;
};

export type UpdateFinanceStatusInput = {
  status: FinanceTransactionStatus;
  note?: string | null;
};

export type ClubDuesCycleStatus = "OPEN" | "CLOSED";

export type ClubDuesPaymentStatus = "UNPAID" | "PAID";

export type ClubDuesCycle = {
  id: string;
  clubId: string;
  title: string;
  amount: number;
  dueDate?: string | null;
  note?: string | null;
  status: ClubDuesCycleStatus;
  totalMembers: number;
  paidCount: number;
  unpaidCount: number;
  totalCollected: number;
  createdAt: string;
};

export type ClubDuesPayment = {
  id: string;
  cycleId: string;
  membershipId: string;
  userId: string;
  fullName: string;
  email: string;
  studentCode?: string | null;
  amount: number;
  status: ClubDuesPaymentStatus;
  paidAt?: string | null;
  financeTransactionId?: string | null;
  remindedAt?: string | null;
};

export type CreateDuesCycleInput = {
  title: string;
  amount: number;
  dueDate?: string | null;
  note?: string | null;
};

export type DuesRemindResult = {
  cycleId: string;
  remindedCount: number;
};

export type ClubPollStatus = "OPEN" | "CLOSED";

export type ClubPollOption = {
  id: string;
  label: string;
  sortOrder: number;
  voteCount: number;
  percentage: number;
};

export type ClubPoll = {
  id: string;
  clubId: string;
  departmentId?: string | null;
  departmentName?: string | null;
  title: string;
  description?: string | null;
  status: ClubPollStatus;
  allowMultiple: boolean;
  anonymous: boolean;
  closesAt?: string | null;
  isClosed: boolean;
  createdByUserId: string;
  createdByName?: string | null;
  createdAt: string;
  updatedAt: string;
  totalVoters: number;
  totalVotes: number;
  myOptionIds: string[];
  options: ClubPollOption[];
};

export type CreateClubPollInput = {
  title: string;
  description?: string | null;
  departmentId?: string | null;
  allowMultiple?: boolean;
  anonymous?: boolean;
  closesAt?: string | null;
  options: string[];
};

export function formatVnd(amount: number, opts?: { signed?: boolean; type?: FinanceTransactionType }): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const abs = Math.abs(safe);
  const formatted = new Intl.NumberFormat("vi-VN").format(abs);
  if (opts?.type === "INCOME") return `+${formatted} ₫`;
  if (opts?.type === "EXPENSE") return `-${formatted} ₫`;
  if (opts?.signed && safe > 0) return `+${formatted} ₫`;
  if (safe < 0) return `-${formatted} ₫`;
  return `${formatted} ₫`;
}

export function computePollPercentage(voteCount: number, totalVoters: number): number {
  if (!Number.isFinite(voteCount) || !Number.isFinite(totalVoters) || totalVoters <= 0 || voteCount <= 0) {
    return 0;
  }
  return Math.min(100, Math.round((voteCount * 100) / totalVoters));
}

export function financeCategoryLabel(category: string): string {
  return FINANCE_CATEGORY_LABELS[category] ?? category;
}
