import request from "@/utils/request";
import type { DeptQuery, DeptItem, DeptForm } from "./types";
import type { OptionItem } from "@/api/common";

const DEPT_BASE_URL = "/api/v1/departments";

function mapDeptNode(node: any): DeptItem {
  return {
    id: node.id,
    parentId: node.parentId || "0",
    name: node.name,
    code: node.code,
    sort: node.sort ?? 0,
    status: node.status ? 1 : 0,
    createTime: node.createdAt,
    children: Array.isArray(node.children) ? node.children.map(mapDeptNode) : [],
  } as DeptItem;
}

function mapDeptOption(node: any): OptionItem {
  return {
    value: node.id,
    label: node.name,
    children: Array.isArray(node.children) && node.children.length > 0 ? node.children.map(mapDeptOption) : undefined,
  };
}

const DeptAPI = {
  /**
   * 获取部门树形列表（适配 NestJS /departments）
   */
  async getList(queryParams?: DeptQuery): Promise<DeptItem[]> {
    const res = await request<unknown, any[]>({
      url: DEPT_BASE_URL,
      method: "get",
    });
    const tree = (res || []).map(mapDeptNode);
    if (queryParams?.keywords) {
      const kw = queryParams.keywords.toLowerCase();
      const filterNodes = (nodes: DeptItem[]): DeptItem[] =>
        nodes.reduce<DeptItem[]>((acc, n) => {
          const children = filterNodes(n.children || []);
          if (n.name.toLowerCase().includes(kw) || children.length > 0) {
            acc.push({ ...n, children });
          }
          return acc;
        }, []);
      return filterNodes(tree);
    }
    return tree;
  },

  /**
   * 获取部门下拉数据源
   */
  async getOptions(): Promise<OptionItem[]> {
    const res = await request<unknown, any[]>({ url: DEPT_BASE_URL, method: "get" });
    return (res || []).map(mapDeptOption);
  },

  /**
   * 获取部门表单数据
   */
  async getFormData(id: string): Promise<DeptForm> {
    const list = await request<unknown, any[]>({ url: `${DEPT_BASE_URL}/flat`, method: "get" });
    const found = (list || []).find((d) => d.id === id) || {};
    return {
      id: found.id,
      parentId: found.parentId || "0",
      name: found.name || "",
      code: found.code || "",
      sort: found.sort ?? 0,
      status: found.status ? 1 : 0,
    } as DeptForm;
  },

  /**
   * 新增部门
   */
  create(data: DeptForm) {
    return request({
      url: DEPT_BASE_URL,
      method: "post",
      data: {
        name: data.name,
        code: data.code || `DEPT_${Date.now()}`,
        parentId: data.parentId && data.parentId !== "0" ? data.parentId : undefined,
        sort: Number(data.sort ?? 0),
        status: data.status !== 0,
      },
    });
  },

  /**
   * 修改部门
   */
  update(id: string, data: DeptForm) {
    return request({
      url: `${DEPT_BASE_URL}/${id}`,
      method: "patch",
      data: {
        name: data.name,
        parentId: data.parentId && data.parentId !== "0" ? data.parentId : undefined,
        sort: Number(data.sort ?? 0),
        status: data.status !== 0,
      },
    });
  },

  /**
   * 批量删除部门
   */
  async deleteByIds(ids: string) {
    const idList = ids.split(",").filter(Boolean);
    for (const id of idList) {
      await request({ url: `${DEPT_BASE_URL}/${id}`, method: "delete" });
    }
  },
};

export default DeptAPI;

export * from "./types";
