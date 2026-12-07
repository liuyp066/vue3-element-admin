import request from "@/utils/request";
import type {
  UserInfo,
  UserForm,
  UserQuery,
  UserItem,
  UserProfileDetail,
  UserProfileForm,
  PasswordChangeForm,
  PasswordVerifyForm,
  MobileUpdateForm,
  EmailUpdateForm,
} from "./types";
import type { ExcelResult, OptionItem, PageResult } from "@/api/common";

const USER_BASE_URL = "/api/v1/users";

const UserAPI = {
  /**
   * 获取当前用户资料、角色与权限（映射 NestJS /users/me 响应）
   */
  async getInfo(): Promise<UserInfo> {
    const res = await request<unknown, any>({
      url: `${USER_BASE_URL}/me`,
      method: "get",
    });
    const fullName = [res.firstName, res.lastName].filter(Boolean).join(" ").trim();
    return {
      userId: res.id,
      username: res.email,
      nickname: fullName || res.email,
      avatar: "",
      roles: res.roles ?? [],
      perms: res.permissions ?? [],
    };
  },

  /**
   * 获取用户分页列表（适配 NestJS /users 数组响应）
   */
  async getPage(queryParams: UserQuery): Promise<PageResult<UserItem>> {
    const res = await request<unknown, any[]>({
      url: USER_BASE_URL,
      method: "get",
    });
    let list = (res || []).map((u) => {
      const fullName = [u.firstName, u.lastName].filter(Boolean).join(" ").trim();
      return {
        id: u.id,
        username: u.email,
        nickname: fullName || u.email,
        gender: 1,
        deptName: "总行/政企中心",
        roleNames: (u.roles || []).join(", "),
        mobile: "-",
        email: u.email,
        status: u.isActive ? 1 : 0,
        createTime: u.createdAt,
      } as UserItem;
    });
    if (queryParams?.keywords) {
      const kw = queryParams.keywords.toLowerCase();
      list = list.filter(
        (u) =>
          (u.username || "").toLowerCase().includes(kw) ||
          (u.nickname || "").toLowerCase().includes(kw),
      );
    }
    return { list, total: list.length };
  },

  /**
   * 获取用户表单详情
   */
  async getFormData(userId: string): Promise<UserForm> {
    const u = await request<unknown, any>({
      url: `${USER_BASE_URL}/${userId}`,
      method: "get",
    });
    return {
      id: u.id,
      username: u.email,
      nickname: [u.firstName, u.lastName].filter(Boolean).join(" ").trim() || u.email,
      email: u.email,
      status: u.isActive ? 1 : 0,
      roleIds: [],
    } as UserForm;
  },

  /**
   * 添加用户
   */
  create(data: UserForm) {
    return request({
      url: USER_BASE_URL,
      method: "post",
      data,
    });
  },

  /**
   * 修改用户
   */
  update(id: string, data: UserForm) {
    return request({
      url: `${USER_BASE_URL}/${id}`,
      method: "put",
      data,
    });
  },

  /**
   * 修改用户启用状态
   */
  updateStatus(userId: string, status: 0 | 1) {
    return request({
      url: `${USER_BASE_URL}/${userId}/status`,
      method: "patch",
      params: { status },
    });
  },

  /**
   * 修改用户密码
   */
  resetPassword(id: string, password: string) {
    return request({
      url: `${USER_BASE_URL}/${id}/password/reset`,
      method: "put",
      data: { password },
    });
  },

  /**
   * 批量删除用户，ID 以英文逗号分隔
   */
  deleteByIds(ids: string) {
    return request({
      url: `${USER_BASE_URL}/${ids}`,
      method: "delete",
    });
  },

  /**
   * 下载用户导入模板
   */
  downloadTemplate() {
    return request<Blob>({
      url: `${USER_BASE_URL}/template`,
      method: "get",
      responseType: "blob",
    });
  },

  /**
   * 导出用户
   */
  export(queryParams: Omit<UserQuery, "pageNum" | "pageSize">) {
    return request<Blob>({
      url: `${USER_BASE_URL}/export`,
      method: "get",
      params: queryParams,
      responseType: "blob",
    });
  },

  /**
   * 导入用户
   */
  import(file: File) {
    const formData = new FormData();
    formData.append("file", file);
    return request<unknown, ExcelResult>({
      url: `${USER_BASE_URL}/import`,
      method: "post",
      data: formData,
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  },

  /**
   * 获取个人中心用户信息
   */
  getProfile() {
    return request<unknown, UserProfileDetail>({
      url: `${USER_BASE_URL}/profile`,
      method: "get",
    });
  },

  /**
   * 修改个人中心用户信息
   */
  updateProfile(data: UserProfileForm) {
    return request({
      url: `${USER_BASE_URL}/profile`,
      method: "put",
      data,
    });
  },

  /**
   * 修改个人中心用户密码
   */
  changePassword(data: PasswordChangeForm) {
    return request({
      url: `${USER_BASE_URL}/password`,
      method: "put",
      data,
    });
  },

  /**
   * 发送短信验证码（绑定或更换手机号）
   */
  sendMobileCode(mobile: string) {
    return request({
      url: `${USER_BASE_URL}/mobile/code`,
      method: "post",
      params: { mobile },
    });
  },

  /**
   * 绑定或更换手机号
   */
  bindOrChangeMobile(data: MobileUpdateForm) {
    return request({
      url: `${USER_BASE_URL}/mobile`,
      method: "put",
      data,
    });
  },

  /**
   * 解绑手机号
   */
  unbindMobile(data: PasswordVerifyForm) {
    return request({
      url: `${USER_BASE_URL}/mobile`,
      method: "delete",
      data,
    });
  },

  /**
   * 发送邮箱验证码（绑定或更换邮箱）
   */
  sendEmailCode(email: string) {
    return request({
      url: `${USER_BASE_URL}/email/code`,
      method: "post",
      params: { email },
    });
  },

  /**
   * 绑定或更换邮箱
   */
  bindOrChangeEmail(data: EmailUpdateForm) {
    return request({
      url: `${USER_BASE_URL}/email`,
      method: "put",
      data,
    });
  },

  /**
   * 解绑邮箱
   */
  unbindEmail(data: PasswordVerifyForm) {
    return request({
      url: `${USER_BASE_URL}/email`,
      method: "delete",
      data,
    });
  },

  /**
   * 获取用户下拉列表
   */
  getOptions() {
    return request<unknown, OptionItem[]>({
      url: `${USER_BASE_URL}/options`,
      method: "get",
    });
  },
};

export default UserAPI;

export * from "./types";
