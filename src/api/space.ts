import request from "@/utils/request";

export interface SpaceTagSummary {
  tagNo: number;
  total: number;
  managerCnt: number;
  zhiqiCnt: number;
  wuchudianCnt: number;
  visitedCustomers: number;
  totalVisits: number;
  clueCustomers: number;
  clueCount: number;
  clueAmount: number;
  unmatchedCustomers: number;
}

export interface SpaceSummaryRes {
  totalCustomers: number;
  branches: string[];
  tags: SpaceTagSummary[];
}

export interface SpaceClueItem {
  clueId: string;
  clueName: string;
  customerName: string;
  manager: string;
  annualizedAmount: number;
  clueStatus: string;
  clueTime: string;
}

export interface SpaceCustomerItem {
  id: number;
  sheetType: string;
  seqNo: number;
  customerName: string;
  branch: string;
  manager: string;
  vip1: string;
  vip2: string;
  tagValue: string;
  tagValues: Record<string, string>;
  extraInfo: Record<string, string> | null;
  excelVisitDate: string;
  excelVisitInfo: string | null;
  excelClueInfo: string | null;
  matchStatus: "matched" | "unmatched" | "no_vip";
  visitCount: number;
  lastVisitDate: string;
  clueCount: number;
  clueAmount: number;
  clues: SpaceClueItem[];
}

export interface SpaceMatchStats {
  total: number;
  matched: number;
  vipUnmatched: number;
  noVip: number;
}

export interface SpaceCustomersRes {
  total: number;
  page: number;
  pageSize: number;
  matchStats?: SpaceMatchStats;
  items: SpaceCustomerItem[];
}

export const SpaceAPI = {
  getSummary() {
    return request<any, SpaceSummaryRes>({
      url: "/space/summary",
      method: "get",
    });
  },
  getCustomers(params: {
    tagNo?: number;
    sheetType?: string;
    branch?: string;
    matchedFilter?: string;
    keyword?: string;
    page?: number;
    pageSize?: number;
  }) {
    return request<any, SpaceCustomersRes>({
      url: "/space/customers",
      method: "get",
      params,
    });
  },
};
