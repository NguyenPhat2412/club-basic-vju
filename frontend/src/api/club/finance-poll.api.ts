import { api, apiBlob, apiForm, cleanParams } from "@/lib/api/client";
import { API_ROUTES } from "@/lib/api/routes";
import type {
  ClubDuesCycle,
  ClubDuesPayment,
  ClubFinanceSummary,
  ClubFinanceTransaction,
  ClubPoll,
  ClubPollStatus,
  CreateClubPollInput,
  CreateDuesCycleInput,
  CreateFinanceTransactionInput,
  DuesRemindResult,
  FinanceReceiptUpload,
  FinanceTransactionStatus,
  FinanceTransactionType,
  UpdateFinanceStatusInput,
} from "@/types/club/finance-poll.types";

export const financePollApi = {
  clubFinance: (
    clubId: string,
    query?: {
      txType?: FinanceTransactionType | "";
      status?: FinanceTransactionStatus | "";
      eventId?: string;
      search?: string;
    },
  ) => {
    const qs = cleanParams({
      txType: query?.txType || undefined,
      status: query?.status || undefined,
      eventId: query?.eventId || undefined,
      search: query?.search?.trim() || undefined,
    });
    return api<ClubFinanceSummary>(`/clubs/${clubId}/finance${qs ? `?${qs}` : ""}`);
  },

  createClubFinanceTransaction: (clubId: string, body: CreateFinanceTransactionInput) =>
    api<ClubFinanceTransaction>(`/clubs/${clubId}/finance`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  uploadClubFinanceReceipt: (clubId: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return apiForm<FinanceReceiptUpload>(API_ROUTES.clubs.financeReceipts(clubId), form);
  },

  getClubFinanceReceiptBlob: (clubId: string, txId: string) =>
    apiBlob(API_ROUTES.clubs.financeTxReceipt(clubId, txId)),

  updateClubFinanceStatus: (clubId: string, txId: string, body: UpdateFinanceStatusInput) =>
    api<ClubFinanceTransaction>(`/clubs/${clubId}/finance/${txId}/status`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  deleteClubFinanceTransaction: (clubId: string, txId: string) =>
    api<void>(`/clubs/${clubId}/finance/${txId}`, {
      method: "DELETE",
    }),

  listClubDuesCycles: (clubId: string) =>
    api<ClubDuesCycle[]>(API_ROUTES.clubs.duesCycles(clubId)),

  createClubDuesCycle: (clubId: string, body: CreateDuesCycleInput) =>
    api<ClubDuesCycle>(API_ROUTES.clubs.duesCycles(clubId), {
      method: "POST",
      body: JSON.stringify(body),
    }),

  listClubDuesPayments: (clubId: string, cycleId: string) =>
    api<ClubDuesPayment[]>(API_ROUTES.clubs.duesCyclePayments(clubId, cycleId)),

  markDuesPaymentPaid: (clubId: string, cycleId: string, paymentId: string) =>
    api<ClubDuesPayment>(API_ROUTES.clubs.duesPaymentMarkPaid(clubId, cycleId, paymentId), {
      method: "POST",
    }),

  remindClubDuesUnpaid: (clubId: string, cycleId: string) =>
    api<DuesRemindResult>(API_ROUTES.clubs.duesCycleRemind(clubId, cycleId), {
      method: "POST",
    }),

  clubPolls: (
    clubId: string,
    query?: {
      status?: ClubPollStatus | "";
      departmentId?: string;
    },
  ) => {
    const qs = cleanParams({
      status: query?.status || undefined,
      departmentId: query?.departmentId || undefined,
    });
    return api<ClubPoll[]>(`/clubs/${clubId}/polls${qs ? `?${qs}` : ""}`);
  },

  createClubPoll: (clubId: string, body: CreateClubPollInput) =>
    api<ClubPoll>(`/clubs/${clubId}/polls`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  voteClubPoll: (clubId: string, pollId: string, optionIds: string[]) =>
    api<ClubPoll>(`/clubs/${clubId}/polls/${pollId}/vote`, {
      method: "POST",
      body: JSON.stringify({ optionIds }),
    }),

  updateClubPollStatus: (clubId: string, pollId: string, status: ClubPollStatus) =>
    api<ClubPoll>(`/clubs/${clubId}/polls/${pollId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  deleteClubPoll: (clubId: string, pollId: string) =>
    api<void>(`/clubs/${clubId}/polls/${pollId}`, {
      method: "DELETE",
    }),
};
