<template>
  <div class="app-container">
    <el-card shadow="never" class="mb-4">
      <el-form :inline="true" :model="queryParams" class="flex flex-wrap gap-2">
        <el-form-item label="支局">
          <el-select v-model="queryParams.branch" placeholder="全部支局" clearable style="width: 200px">
            <el-option v-for="b in branchOptions" :key="b" :label="b" :value="b" />
          </el-select>
        </el-form-item>
        <el-form-item label="匹配状态">
          <el-select v-model="queryParams.matchStatus" placeholder="全部状态" clearable style="width: 150px">
            <el-option v-for="s in statusOptions" :key="s" :label="s" :value="s" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键词">
          <el-input
            v-model="queryParams.keyword"
            placeholder="网格名 / 对照名 / 包区编号"
            clearable
            style="width: 220px"
            @keyup.enter="handleQuery"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleQuery">查询</el-button>
          <el-button v-if="canManage" type="success" @click="openCreateDialog">+ 新增包区网格</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never">
      <el-table v-loading="loading" :data="tableData" border stripe>
        <el-table-column prop="branch" label="支局" width="180" />
        <el-table-column prop="gridName" label="网格名称" min-width="160" />
        <el-table-column prop="mappingName" label="对照名称" min-width="150" />
        <el-table-column prop="areaId" label="包区编号" width="120" />
        <el-table-column label="匹配状态" width="120">
          <template #default="{ row }">
            <el-tag :type="row.matchStatus === '精准匹配' ? 'success' : row.matchStatus === '仅映射表' ? 'info' : 'warning'">
              {{ row.matchStatus || "-" }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="remark" label="备注" min-width="130" />
        <el-table-column prop="sourceType" label="来源" width="130" />
        <el-table-column v-if="canManage" label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEditDialog(row)">编辑</el-button>
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="mt-4 flex justify-end">
        <el-pagination
          v-model:current-page="queryParams.page"
          v-model:page-size="queryParams.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next"
          @current-change="fetchData"
          @size-change="handleQuery"
        />
      </div>
    </el-card>

    <!-- 新增 / 编辑弹窗 -->
    <el-dialog v-model="formVisible" :title="form.id ? '编辑包区网格' : '新增包区网格'" width="520px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="支局" prop="branch">
          <el-select
            v-model="form.branch"
            placeholder="选择或输入支局"
            filterable
            allow-create
            default-first-option
            style="width: 100%"
          >
            <el-option v-for="b in branchOptions" :key="b" :label="b" :value="b" />
          </el-select>
        </el-form-item>
        <el-form-item label="网格名称" prop="gridName">
          <el-input v-model="form.gridName" placeholder="如 大创一聚类" />
        </el-form-item>
        <el-form-item label="对照名称">
          <el-input v-model="form.mappingName" placeholder="留空则与网格名称一致" />
        </el-form-item>
        <el-form-item label="包区编号">
          <el-input v-model="form.areaId" />
        </el-form-item>
        <el-form-item label="匹配状态">
          <el-select v-model="form.matchStatus" style="width: 100%" allow-create filterable default-first-option>
            <el-option label="精准匹配" value="精准匹配" />
            <el-option label="未匹配" value="未匹配" />
            <el-option label="仅映射表" value="仅映射表" />
          </el-select>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitForm">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ProfileAPI, type GridAreaItem } from "@/api/profile";
import { useUserStoreHook } from "@/stores/user";
import type { FormInstance, FormRules } from "element-plus";

defineOptions({ name: "DictGridArea" });

// 写操作仅管理员可见（后端同样以 ADMIN 角色兜底）
const canManage = computed(() => (useUserStoreHook().userInfo.roles ?? []).includes("ADMIN"));

const loading = ref(false);
const submitting = ref(false);
const tableData = ref<GridAreaItem[]>([]);
const total = ref(0);
const branchOptions = ref<string[]>([]);
const statusOptions = ref<string[]>([]);

const queryParams = reactive({
  branch: "",
  matchStatus: "",
  keyword: "",
  page: 1,
  pageSize: 20,
});

const formVisible = ref(false);
const formRef = ref<FormInstance>();
const form = reactive<Partial<GridAreaItem>>({
  id: undefined,
  branch: "",
  gridName: "",
  mappingName: "",
  areaId: "",
  matchStatus: "未匹配",
  remark: "",
});

const rules: FormRules = {
  branch: [{ required: true, message: "请选择支局", trigger: "change" }],
  gridName: [{ required: true, message: "请输入网格名称", trigger: "blur" }],
};

async function fetchData() {
  loading.value = true;
  try {
    const res = await ProfileAPI.getGridAreas({
      branch: queryParams.branch || undefined,
      matchStatus: queryParams.matchStatus || undefined,
      keyword: queryParams.keyword || undefined,
      page: queryParams.page,
      pageSize: queryParams.pageSize,
    });
    tableData.value = res.list;
    total.value = res.total;
    branchOptions.value = res.branches?.length ? res.branches : branchOptions.value;
    statusOptions.value = res.matchStatuses ?? [];
  } finally {
    loading.value = false;
  }
}

function handleQuery() {
  queryParams.page = 1;
  fetchData();
}

function openCreateDialog() {
  Object.assign(form, {
    id: undefined,
    branch: queryParams.branch || "",
    gridName: "",
    mappingName: "",
    areaId: "",
    matchStatus: "未匹配",
    remark: "",
  });
  formVisible.value = true;
}

function openEditDialog(row: any) {
  Object.assign(form, {
    id: row.id,
    branch: row.branch,
    gridName: row.gridName,
    mappingName: row.mappingName,
    areaId: row.areaId,
    matchStatus: row.matchStatus,
    remark: row.remark,
  });
  formVisible.value = true;
}

async function submitForm() {
  if (!formRef.value) return;
  await formRef.value.validate(async (valid) => {
    if (!valid) return;
    submitting.value = true;
    try {
      const payload = {
        branch: form.branch,
        gridName: form.gridName,
        mappingName: form.mappingName,
        areaId: form.areaId,
        matchStatus: form.matchStatus,
        remark: form.remark,
      };
      if (form.id) {
        await ProfileAPI.updateGridArea(form.id, payload);
        ElMessage.success("修改成功");
      } else {
        await ProfileAPI.createGridArea(payload);
        ElMessage.success("新增成功");
      }
      formVisible.value = false;
      fetchData();
    } finally {
      submitting.value = false;
    }
  });
}

async function handleDelete(row: any) {
  await ElMessageBox.confirm(
    `确认删除「${row.branch} / ${row.gridName}」吗？`,
    "提示",
    { type: "warning" },
  );
  await ProfileAPI.removeGridArea(row.id);
  ElMessage.success("删除成功");
  fetchData();
}

onMounted(fetchData);
</script>
