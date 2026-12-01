import { api, cleanParams } from "@/lib/api/client";
import type {
  ClubFinanceSummary,
  ClubFinanceTransaction,
  ClubPoll,
  ClubPollStatus,
  CreateClubPollInput,
  CreateFinanceTransactionInput,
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

  updateClubFinanceStatus: (clubId: string, txId: string, body: UpdateFinanceStatusInput) =>
    api<ClubFinanceTransaction>(`/clubs/${clubId}/finance/${txId}/status`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  deleteClubFinanceTransaction: (clubId: string, txId: string) =>
    api<void>(`/clubs/${clubId}/finance/${txId}`, {
      method: "DELETE",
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
