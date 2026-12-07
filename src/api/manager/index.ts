import request from "@/utils/request";

export interface ManagerAbilityItem {
  id: string;
  period: string;
  dimension: string;
  score: number;
  source: string;
  remark?: string;
}

export interface ManagerPerformanceItem {
  id: string;
  period: string;
  aum: number;
  newCustomers: number;
  revenue: number;
  targetRate: number;
}

export interface ManagerProfileItem {
  id: string;
  empNo: string;
  name: string;
  gender: string;
  phone?: string;
  email?: string;
  level: string;
  hireDate?: string;
  mentor?: string;
  bio?: string;
  status: string;
  departmentId?: string;
  department?: { id: string; name: string; code: string };
  abilities?: ManagerAbilityItem[];
  performances?: ManagerPerformanceItem[];
  customers?: CustomerItem[];
  _count?: { customers: number };
}

export interface CustomerItem {
  id: string;
  name: string;
  phone?: string;
  company?: string;
  tier: string;
  aum: number;
  status: string;
  assignedAt?: string;
  managerId?: string | null;
  manager?: { id: string; empNo: string; name: string } | null;
}

export interface DepartmentTreeItem {
  id: string;
  name: string;
  code: string;
  parentId?: string | null;
  leader?: string | null;
  sort: number;
  status: boolean;
  children?: DepartmentTreeItem[];
}

export const ManagerAPI = {
  getWechatRpaPortrait() {
    return request<unknown, any>({
      url: "/api/v1/managers/wechatrpa-portrait",
      method: "get",
    });
  },
  getSummary() {
    return request<unknown, any>({
      url: "/api/v1/managers/dashboard/summary",
      method: "get",
    });
  },
  getPage(params: {
    keyword?: string;
    departmentId?: string;
    level?: string;
    month?: string;
    page?: number;
    pageSize?: number;
  }) {
    return request<unknown, { list: ManagerProfileItem[]; total: number }>({
      url: "/api/v1/managers",
      method: "get",
      params,
    });
  },
  getMonths() {
    return request<unknown, string[]>({
      url: "/api/v1/managers/months",
      method: "get",
    });
  },
  getDetail(id: string) {
    return request<unknown, ManagerProfileItem>({
      url: `/api/v1/managers/${id}`,
      method: "get",
    });
  },
  create(data: Partial<ManagerProfileItem>) {
    return request({ url: "/api/v1/managers", method: "post", data });
  },
  update(id: string, data: Partial<ManagerProfileItem>) {
    return request({ url: `/api/v1/managers/${id}`, method: "patch", data });
  },
  remove(id: string) {
    return request({ url: `/api/v1/managers/${id}`, method: "delete" });
  },
  upsertAbility(
    id: string,
    data: { period: string; dimension: string; score: number; remark?: string },
  ) {
    return request({ url: `/api/v1/managers/${id}/abilities`, method: "post", data });
  },
  upsertPerformance(
    id: string,
    data: { period: string; aum: number; newCustomers: number; revenue: number; targetRate: number },
  ) {
    return request({ url: `/api/v1/managers/${id}/performances`, method: "post", data });
  },
};

export const CustomerAPI = {
  getPage(params: {
    keyword?: string;
    tier?: string;
    poolOnly?: string;
    page?: number;
    pageSize?: number;
  }) {
    return request<unknown, { list: CustomerItem[]; total: number }>({
      url: "/api/v1/customers",
      method: "get",
      params,
    });
  },
  create(data: Partial<CustomerItem>) {
    return request({ url: "/api/v1/customers", method: "post", data });
  },
  assign(id: string, managerId: string | null) {
    return request({
      url: `/api/v1/customers/${id}/assign`,
      method: "patch",
      data: { managerId },
    });
  },
  remove(id: string) {
    return request({ url: `/api/v1/customers/${id}`, method: "delete" });
  },
};

export const DeptAPI = {
  getTree() {
    return request<unknown, DepartmentTreeItem[]>({
      url: "/api/v1/departments",
      method: "get",
    });
  },
  getFlat() {
    return request<unknown, DepartmentTreeItem[]>({
      url: "/api/v1/departments/flat",
      method: "get",
    });
  },
};

export const AuditLogAPI = {
  getPage(params: { page?: number; pageSize?: number }) {
    return request<unknown, { list: any[]; total: number }>({
      url: "/api/v1/logs",
      method: "get",
      params,
    });
  },
};
