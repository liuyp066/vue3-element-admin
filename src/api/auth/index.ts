import request from "@/utils/request";
import { AuthStorage } from "@/utils/auth";
import type {
  CaptchaInfo,
  LoginRequest,
  LoginResult,
  QrCodeGenerateResult,
  QrCodeStatusResult,
} from "./types";

const AUTH_BASE_URL = "/api/v1/auth";

/**
 * OIDC 授权入口，末段对应后端 registrationId
 */
export const OIDC_AUTHORIZATION_URL = "/oauth2/authorization/youlai";

const AuthAPI = {
  /**
   * 登录（适配 NestJS email + password 接口）
   */
  login(data: LoginRequest) {
    const email = data.username.includes("@") ? data.username : `${data.username}@example.com`;
    return request<unknown, LoginResult>({
      url: `${AUTH_BASE_URL}/login`,
      method: "post",
      data: {
        email,
        password: data.password,
      },
      anonymous: true,
    });
  },

  /**
   * 本地生成图形验证码占位（NestJS 后端无需图形验证码）
   */
  async getCaptcha(): Promise<CaptchaInfo> {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="36"><rect width="100" height="36" fill="#eef5ff"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-size="18" font-family="monospace" font-weight="bold" fill="#409eff" letter-spacing="4">8888</text></svg>`;
    return {
      captchaId: "local-bypass",
      captchaBase64: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`,
    };
  },

  /**
   * 退出登录（适配 NestJS POST /auth/logout）
   */
  logout() {
    const refreshToken = AuthStorage.getRefreshToken();
    return request<unknown, { logoutUrl: string | null }>({
      url: `${AUTH_BASE_URL}/logout`,
      method: "post",
      data: { refreshToken },
    });
  },

  /**
   * 切换租户并重新签发令牌
   */
  switchTenant(tenantId: number) {
    return request<unknown, LoginResult>({
      url: `${AUTH_BASE_URL}/switch-tenant`,
      method: "post",
      silentErrorStatuses: [404, 405, 501],
      params: { tenantId },
    });
  },

  /**
   * 用刷新令牌换取新的访问令牌（适配 NestJS POST /auth/refresh）
   */
  refreshToken(refreshToken: string) {
    return request<unknown, LoginResult>({
      url: `${AUTH_BASE_URL}/refresh`,
      method: "post",
      data: { refreshToken },
      anonymous: true,
    });
  },

  /**
   * 生成扫码登录票据
   */
  generateQrCode(): Promise<QrCodeGenerateResult> {
    return request<unknown, QrCodeGenerateResult>({
      url: `${AUTH_BASE_URL}/qr-code/generate`,
      method: "post",
      anonymous: true,
    });
  },

  /**
   * 轮询扫码登录状态
   */
  getQrCodeStatus(ticket: string): Promise<QrCodeStatusResult> {
    return request<unknown, QrCodeStatusResult>({
      url: `${AUTH_BASE_URL}/qr-code/status`,
      method: "get",
      params: { ticket },
      anonymous: true,
    });
  },

  /**
   * 用票据换取登录令牌
   */
  qrLogin(ticket: string): Promise<LoginResult> {
    return request<unknown, LoginResult>({
      url: `${AUTH_BASE_URL}/qr-code/login`,
      method: "post",
      data: { ticket },
      anonymous: true,
    });
  },

  /**
   * 用 OIDC 登录票据换取本地令牌
   */
  exchangeOidcTicket(ticket: string): Promise<LoginResult> {
    return request<unknown, LoginResult>({
      url: `${AUTH_BASE_URL}/oidc/tickets/exchange`,
      method: "post",
      data: { ticket },
      anonymous: true,
    });
  },
};

export default AuthAPI;

export * from "./types";
