import { isAxiosError } from "axios";
import { ApiCodeEnum } from "@/enums/api";
import request from "@/utils/request";
import type {
  CreateRealtimeTicketRequest,
  PresenceSnapshot,
  RealtimeTicketResponse,
} from "@/utils/realtime/protocol";

const REALTIME_BASE_URL = "/api/v1/realtime";

const RealtimeAPI = {
  /**
   * 获取连接票据；暂未开启实时 WebSocket 服务，直接返回 null 避免 404 报错
   */
  async createTicket(_data: CreateRealtimeTicketRequest): Promise<RealtimeTicketResponse | null> {
    return null;
  },

  /**
   * 查询当前节点的在线人数快照
   */
  getPresenceSnapshot() {
    return request<unknown, PresenceSnapshot>({
      url: `${REALTIME_BASE_URL}/presence`,
      method: "get",
    });
  },
};

export default RealtimeAPI;
