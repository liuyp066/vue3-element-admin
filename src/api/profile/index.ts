import request from "@/utils/request";

export interface GridAreaItem {
  id: number;
  gridKey: string;
  areaId: string;
  branch: string;
  gridName: string;
  mappingName: string;
  matchStatus: string;
  remark: string;
  sourceType: string;
  batchFile: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface GridAreaPage {
  list: GridAreaItem[];
  total: number;
  page: number;
  pageSize: number;
  branches: string[];
  matchStatuses: string[];
}

export const ProfileAPI = {
  getPortrait() {
    return request<unknown, any>({ url: "/profile/portrait", method: "get" });
  },
  getManagers(params?: any) {
    return request<unknown, any>({ url: "/profile/managers", method: "get", params });
  },
  getManagerDetail(name: string) {
    return request<unknown, any>({ url: `/profile/managers/${encodeURIComponent(name)}`, method: "get" });
  },
  getStats() {
    return request<unknown, any>({ url: "/profile/stats", method: "get" });
  },
  getMonths() {
    return request<unknown, string[]>({ url: "/profile/months", method: "get" });
  },
  getBranches() {
    return request<unknown, string[]>({ url: "/profile/branches", method: "get" });
  },
  getGridAnalysis(start?: string, end?: string) {
    return request<unknown, any>({
      url: "/profile/grid-analysis",
      method: "get",
      params: { start, end },
    });
  },
  /** 三级收入逐级下钻：支局 -> 包区网格 -> 客户 -> 产品 */
  getRevenueDrill(params?: {
    level?: string;
    branch?: string;
    grid?: string;
    customer?: string;
    vipCard?: string;
    start?: string;
    end?: string;
  }) {
    return request<unknown, any>({
      url: "/profile/revenue-drill",
      method: "get",
      params,
    });
  },
  /** 包区网格对照表维护（列表 / 增删改，写操作仅管理员） */
  getGridAreas(params?: {
    branch?: string;
    keyword?: string;
    matchStatus?: string;
    sourceType?: string;
    page?: number;
    pageSize?: number;
  }) {
    return request<unknown, GridAreaPage>({ url: "/profile/grid-areas", method: "get", params });
  },
  createGridArea(data: Partial<GridAreaItem>) {
    return request({ url: "/profile/grid-areas", method: "post", data });
  },
  updateGridArea(id: number, data: Partial<GridAreaItem>) {
    return request({ url: `/profile/grid-areas/${id}`, method: "patch", data });
  },
  removeGridArea(id: number) {
    return request({ url: `/profile/grid-areas/${id}`, method: "delete" });
  },
  getCustomerDetail(name: string) {
    return request<unknown, any>({ url: "/profile/customer-detail", method: "get", params: { name } });
  },
  calculate(filter: any = {}) {
    return request({ url: "/profile/calculate", method: "post", data: filter });
  },
  getImportOverview() {
    return request<unknown, any>({ url: "/profile/import/overview", method: "get" });
  },
  previewImportFile(file: File) {
    const fd = new FormData();
    fd.append("file", file);
    return request<unknown, any>({
      url: "/profile/import/preview",
      method: "post",
      data: fd,
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 120000,
    });
  },
  executeImportFile(file: File, overrideType?: string, autoRecalc = true) {
    const fd = new FormData();
    fd.append("file", file);
    if (overrideType) fd.append("overrideType", overrideType);
    fd.append("autoRecalc", String(autoRecalc));
    return request<unknown, any>({
      url: "/profile/import/execute",
      method: "post",
      data: fd,
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 300000,
    });
  },
  uploadFile(file: File) {
    const fd = new FormData();
    fd.append("file", file);
    return request({
      url: "/profile/import/upload",
      method: "post",
      data: fd,
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  scanDir(dirPath: string) {
    return request({ url: "/profile/import/dir", method: "post", data: { dirPath } });
  },
};
