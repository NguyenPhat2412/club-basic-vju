export type UnionBookStatus = "NOT_SUBMITTED" | "SUBMITTED" | "RETURNED";

export type UnionMember = {
  id: string;
  studentCode: string;
  fullName: string;
  cohort: string;
  branch: string;
  bookStatus: UnionBookStatus;
  updatedAt: string;
};

export type UnionMemberList = {
  items: UnionMember[];
  total: number;
  offset: number;
  limit: number;
  cohorts: string[];
  branches: string[];
};

/** Blank fields keep the stored value of a member already in the book. */
export type UnionMemberRow = {
  studentCode: string;
  fullName?: string;
  cohort?: string;
  branch?: string;
  bookStatus?: string;
};

export type UnionMemberImportResult = {
  totalRows: number;
  createdCount: number;
  updatedCount: number;
  errors: { rowNumber: number; identifier: string; message: string }[];
};
