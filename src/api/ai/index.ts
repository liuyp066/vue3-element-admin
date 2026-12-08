import request from "@/utils/request";

export interface AiChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AiChatRecordItem {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  departmentId?: string;
  branchName: string;
  question: string;
  sql?: string;
  answer: string;
  rowCount: number;
  model: string;
  createdAt: string;
}

export interface AiModelConfig {
  id: string;
  name: string | null;
  apiUrl: string;
  apiKey: string;
  model: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AiModelConfigInput = {
  name?: string;
  apiUrl: string;
  apiKey: string;
  model: string;
  isActive?: boolean;
};

export const AolongAiAPI = {
  getModelConfigs() {
    return request<unknown, AiModelConfig[]>({
      url: "/api/v1/ai/model-configs",
      method: "get",
    });
  },

  getActiveModelConfig() {
    return request<unknown, { config: AiModelConfig | null }>({
      url: "/api/v1/ai/model-configs/active",
      method: "get",
    });
  },

  createModelConfig(data: AiModelConfigInput) {
    return request<unknown, AiModelConfig>({
      url: "/api/v1/ai/model-configs",
      method: "post",
      data,
    });
  },

  updateModelConfig(id: string, data: Partial<AiModelConfigInput>) {
    return request<unknown, AiModelConfig>({
      url: `/api/v1/ai/model-configs/${id}`,
      method: "patch",
      data,
    });
  },

  activateModelConfig(id: string) {
    return request<unknown, AiModelConfig>({
      url: `/api/v1/ai/model-configs/${id}/activate`,
      method: "post",
    });
  },

  deleteModelConfig(id: string) {
    return request<unknown, { success: boolean }>({
      url: `/api/v1/ai/model-configs/${id}`,
      method: "delete",
    });
  },

  getSchema() {
    return request<unknown, { schema: string }>({
      url: "/api/v1/ai/schema",
      method: "get",
    });
  },

  querySql(sql: string) {
    return request<unknown, { sql: string; rowCount: number; rows: Record<string, any>[] }>({
      url: "/api/v1/ai/query-sql",
      method: "post",
      data: { sql },
    });
  },

  chat(data: {
    apiUrl: string;
    apiKey: string;
    model: string;
    messages: AiChatMessage[];
    temperature?: number;
  }) {
    return request<unknown, { content: string; usage?: any }>({
      url: "/api/v1/ai/chat",
      method: "post",
      data,
    });
  },

  saveHistory(data: {
    question: string;
    sql?: string;
    answer: string;
    rowCount?: number;
    model?: string;
  }) {
    return request<unknown, AiChatRecordItem>({
      url: "/api/v1/ai/history",
      method: "post",
      data,
    });
  },

  getHistory(params: {
    branchName?: string;
    keyword?: string;
    page?: number;
    pageSize?: number;
  }) {
    return request<
      unknown,
      { list: AiChatRecordItem[]; total: number; scopeLevel: "ALL" | "DEPARTMENT" | "SELF" }
    >({
      url: "/api/v1/ai/history",
      method: "get",
      params,
    });
  },

  getCases() {
    return request<unknown, any[]>({
      url: "/api/v1/ai/cases",
      method: "get",
    });
  },

  viewCase(id: number) {
    return request<unknown, any[]>({
      url: `/api/v1/ai/cases/${id}/view`,
      method: "post",
    });
  },

  rateCase(id: number, data: { rating: number; comment: string; helpful?: boolean }) {
    return request<unknown, any[]>({
      url: `/api/v1/ai/cases/${id}/rate`,
      method: "post",
      data,
    });
  },

  createCase(data: { title: string; category: string; branch: string; summary: string; content: string }) {
    return request<unknown, any[]>({
      url: "/api/v1/ai/cases",
      method: "post",
      data,
    });
  },

  getVideos() {
    return request<unknown, any[]>({
      url: "/api/v1/ai/videos",
      method: "get",
    });
  },

  viewVideo(id: number) {
    return request<unknown, any[]>({
      url: `/api/v1/ai/videos/${id}/view`,
      method: "post",
    });
  },

  getOppDispatches() {
    return request<unknown, { list: any[]; contractors: any[] }>({
      url: "/api/v1/ai/opp-dispatches",
      method: "get",
    });
  },

  createOppDispatch(data: {
    customerName: string;
    oppTitle: string;
    branch: string;
    gridName: string;
    contractorName: string;
    estAmount: number;
    benchmarkNote?: string;
  }) {
    return request<unknown, { list: any[]; contractors: any[] }>({
      url: "/api/v1/ai/opp-dispatches",
      method: "post",
      data,
    });
  },

  updateOppDispatchStatus(id: number, data: { status: string; isBenchmark?: boolean; benchmarkNote?: string }) {
    return request<unknown, { list: any[]; contractors: any[] }>({
      url: `/api/v1/ai/opp-dispatches/${id}/status`,
      method: "post",
      data,
    });
  },

  getCpEvaluations() {
    return request<unknown, any[]>({
      url: "/api/v1/ai/cp-evaluations",
      method: "get",
    });
  },

  rateCpEvaluation(data: {
    targetName: string;
    targetType: string;
    branch: string;
    stdActionScore: number;
    netOpsScore: number;
    cpCollabScore: number;
    actionTags?: string;
    comment?: string;
  }) {
    return request<unknown, any[]>({
      url: "/api/v1/ai/cp-evaluations/rate",
      method: "post",
      data,
    });
  },

  generateEnterpriseReport(data: {
    question: string;
    apiUrl: string;
    apiKey: string;
    model: string;
  }) {
    return request<unknown, { reportId: number; summary: string; report: any }>({
      url: "/api/v1/ai/enterprise-report",
      method: "post",
      data,
      timeout: 120000,
    });
  },

  getEnterpriseReport(id: number) {
    return request<unknown, { id: number; company_name: string; industry: string; report_json: any; created_at: string }>({
      url: `/api/v1/ai/enterprise-report/${id}`,
      method: "get",
    });
  },
};
