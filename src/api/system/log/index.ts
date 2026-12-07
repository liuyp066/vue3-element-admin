import request from "@/utils/request";
import type {
  LogQuery,
  LogItem,
  VisitTrendQuery,
  VisitTrendDetail,
  VisitOverviewDetail,
} from "./types";
import type { PageResult } from "@/api/common";

const LOG_BASE_URL = "/api/v1/logs";

const LogAPI = {
  /**
   * 获取日志分页列表（适配 NestJS /logs 响应字段）
   */
  async getPage(queryParams: LogQuery): Promise<PageResult<LogItem>> {
    const res = await request<unknown, { list: any[]; total: number }>({
      url: LOG_BASE_URL,
      method: "get",
      params: {
        page: queryParams?.pageNum ?? 1,
        pageSize: queryParams?.pageSize ?? 20,
      },
    });
    const list = (res.list || []).map((l) => ({
      id: l.id,
      module: l.module,
      content: l.action,
      requestUri: l.path,
      method: l.method,
      ip: l.ip || "-",
      region: "内网",
      browser: "-",
      os: "-",
      executionTime: l.durationMs ?? 0,
      createTime: l.createdAt,
      operator: l.userEmail || "system",
    })) as LogItem[];
    return { list, total: res.total ?? list.length };
  },

  async getVisitTrend(_queryParams: VisitTrendQuery): Promise<VisitTrendDetail> {
    return { dates: [], pvList: [], ipList: [] };
  },

  async getVisitOverview(): Promise<VisitOverviewDetail> {
    return { todayPvCount: 0, totalPvCount: 0, todayUvCount: 0, totalUvCount: 0 } as any;
  },
};

export default LogAPI;

export * from "./types";
