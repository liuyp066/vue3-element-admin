import request from "@/utils/request";
import type { RoleQuery, RoleItem, RoleForm } from "./types";
import type { OptionItem, PageResult } from "@/api/common";

const ROLE_BASE_URL = "/api/v1/roles";

const RoleAPI = {
  /**
   * 获取角色分页数据（适配 NestJS /roles 数组响应）
   */
  async getPage(queryParams?: RoleQuery): Promise<PageResult<RoleItem>> {
    const res = await request<unknown, any[]>({
      url: ROLE_BASE_URL,
      method: "get",
    });
    let list = (res || []).map((r, idx) => ({
      id: r.id,
      name: r.name,
      code: r.name,
      description: r.description,
      status: 1,
      sort: idx + 1,
      createTime: r.createdAt,
    })) as RoleItem[];

    if (queryParams?.keywords) {
      const kw = queryParams.keywords.toLowerCase();
      list = list.filter((r) => r.name.toLowerCase().includes(kw));
    }
    return { list, total: list.length };
  },

  /**
   * 获取角色下拉数据源
   */
  async getOptions(): Promise<OptionItem[]> {
    const res = await request<unknown, any[]>({ url: ROLE_BASE_URL, method: "get" });
    return (res || []).map((r) => ({ value: r.id, label: r.name }));
  },

  /**
   * 获取角色编码下拉数据源
   */
  async getCodeOptions(): Promise<OptionItem[]> {
    const res = await request<unknown, any[]>({ url: ROLE_BASE_URL, method: "get" });
    return (res || []).map((r) => ({ value: r.name, label: r.name }));
  },

  /**
   * 获取角色的菜单 ID 集合
   */
  async getRoleMenuIds(_roleId: string): Promise<string[]> {
    return [];
  },

  /**
   * 分配菜单权限
   */
  async updateRoleMenus(_roleId: string, _data: number[]) {
    return;
  },

  /**
   * 获取角色表单数据
   */
  async getFormData(id: string): Promise<RoleForm> {
    const r = await request<unknown, any>({ url: `${ROLE_BASE_URL}/${id}`, method: "get" });
    return {
      id: r.id,
      name: r.name,
      code: r.name,
      status: 1,
      sort: 1,
    } as RoleForm;
  },

  /**
   * 获取角色的部门 ID 集合
   */
  async getRoleDeptIds(_roleId: string): Promise<string[]> {
    return [];
  },

  /**
   * 新增角色
   */
  create(data: RoleForm) {
    return request({
      url: ROLE_BASE_URL,
      method: "post",
      data: {
        name: data.code || data.name,
        description: data.name,
      },
    });
  },

  /**
   * 更新角色
   */
  update(id: string, data: RoleForm) {
    return request({
      url: `${ROLE_BASE_URL}/${id}`,
      method: "patch",
      data: {
        description: data.name,
      },
    });
  },

  /**
   * 批量删除角色
   */
  async deleteByIds(_ids: string) {
    ElMessage.warning("系统内置角色不支持直接删除");
  },
};

export default RoleAPI;

export * from "./types";
