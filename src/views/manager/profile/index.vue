<template>
  <div class="app-container">
    <!-- 顶部检索栏 -->
    <el-card shadow="never" class="mb-4">
      <el-form :inline="true" :model="queryParams" class="flex flex-wrap gap-2">
        <el-form-item label="关键字">
          <el-input
            v-model="queryParams.keyword"
            placeholder="姓名 / 工号 / 手机"
            clearable
            style="width: 200px"
            @keyup.enter="handleQuery"
          />
        </el-form-item>
        <el-form-item label="所属部门">
          <el-select
            v-model="queryParams.departmentId"
            placeholder="全部部门"
            clearable
            style="width: 180px"
          >
            <el-option v-for="d in deptList" :key="d.id" :label="d.name" :value="d.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="走访月份">
          <el-select
            v-model="queryParams.month"
            placeholder="全部月份"
            clearable
            style="width: 150px"
            @change="handleQuery"
          >
            <el-option v-for="m in monthList" :key="m" :label="m" :value="m" />
          </el-select>
        </el-form-item>
        <el-form-item label="职级">
          <el-select
            v-model="queryParams.level"
            placeholder="全部职级"
            clearable
            style="width: 140px"
          >
            <el-option label="初级 (JUNIOR)" value="JUNIOR" />
            <el-option label="中级 (INTERMEDIATE)" value="INTERMEDIATE" />
            <el-option label="高级 (SENIOR)" value="SENIOR" />
            <el-option label="资深专家 (EXPERT)" value="EXPERT" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleQuery">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
          <el-button type="success" @click="openCreateDialog">+ 新增客户经理</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 客户经理表格 -->
    <el-card shadow="never">
      <el-table v-loading="loading" :data="tableData" border stripe>
        <el-table-column prop="empNo" label="工号" width="90" />
        <el-table-column prop="name" label="姓名" width="110" />
        <el-table-column label="所属部门" min-width="140">
          <template #default="{ row }">
            {{ row.department?.name || "-" }}
          </template>
        </el-table-column>
        <el-table-column label="综合职级" width="110">
          <template #default="{ row }">
            <el-tag :type="levelTagType(row.level)">{{ levelLabel(row.level) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="入职时间" width="120" align="center">
          <template #default="{ row }">
            {{ formatDate(row.hireDate) }}
          </template>
        </el-table-column>
        <el-table-column label="商机/合同规模(万)" width="140" align="right">
          <template #default="{ row }">
            {{ row.performances?.[0]?.aum?.toLocaleString() ?? 0 }}
          </template>
        </el-table-column>
        <el-table-column label="名下企业" width="100" align="center">
          <template #default="{ row }">
            <el-tag effect="plain">{{ row._count?.customers ?? 0 }} 家</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="mentor" label="评级与工龄" width="135" />
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetailDrawer(row.id)">画像详情</el-button>
            <el-button link type="warning" @click="openAbilityDialog(row)">评估打分</el-button>
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="mt-4 flex justify-end">
        <el-pagination
          v-model:current-page="queryParams.page"
          v-model:page-size="queryParams.pageSize"
          :total="total"
          layout="total, prev, pager, next"
          @current-change="fetchData"
        />
      </div>
    </el-card>

    <!-- 新增弹窗 -->
    <el-dialog v-model="createVisible" title="新增客户经理档案" width="520px">
      <el-form :model="createForm" label-width="90px">
        <el-form-item label="工号" required>
          <el-input v-model="createForm.empNo" placeholder="例如 RM006" />
        </el-form-item>
        <el-form-item label="姓名" required>
          <el-input v-model="createForm.name" placeholder="请输入姓名" />
        </el-form-item>
        <el-form-item label="所属部门">
          <el-select v-model="createForm.departmentId" placeholder="请选择部门" style="width: 100%">
            <el-option v-for="d in deptList" :key="d.id" :label="d.name" :value="d.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="职级">
          <el-select v-model="createForm.level" style="width: 100%">
            <el-option label="初级" value="JUNIOR" />
            <el-option label="中级" value="INTERMEDIATE" />
            <el-option label="高级" value="SENIOR" />
            <el-option label="资深专家" value="EXPERT" />
          </el-select>
        </el-form-item>
        <el-form-item label="联系电话">
          <el-input v-model="createForm.phone" />
        </el-form-item>
        <el-form-item label="个人简介">
          <el-input v-model="createForm.bio" type="textarea" :rows="3" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" @click="submitCreate">确定保存</el-button>
      </template>
    </el-dialog>

    <!-- 能力评估弹窗 -->
    <el-dialog v-model="abilityVisible" title="客户经理能力维度评估" width="460px">
      <el-form :model="abilityForm" label-width="90px">
        <el-form-item label="评估周期">
          <el-input v-model="abilityForm.period" placeholder="2026-Q4" />
        </el-form-item>
        <el-form-item label="能力维度">
          <el-select v-model="abilityForm.dimension" style="width: 100%">
            <el-option label="沟通协调" value="沟通协调" />
            <el-option label="合规风控" value="合规风控" />
            <el-option label="专业知识" value="专业知识" />
            <el-option label="市场拓展" value="市场拓展" />
            <el-option label="客户服务" value="客户服务" />
          </el-select>
        </el-form-item>
        <el-form-item label="评分 (0-100)">
          <el-slider v-model="abilityForm.score" :min="0" :max="100" show-input />
        </el-form-item>
        <el-form-item label="评估备注">
          <el-input v-model="abilityForm.remark" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="abilityVisible = false">取消</el-button>
        <el-button type="primary" @click="submitAbility">提交评分</el-button>
      </template>
    </el-dialog>

    <!-- 详情抽屉 -->
    <el-drawer v-model="detailVisible" title="客户经理完整画像档案" size="560px">
      <div v-if="detailData">
        <el-descriptions :column="2" border class="mb-4">
          <el-descriptions-item label="工号">{{ detailData.empNo }}</el-descriptions-item>
          <el-descriptions-item label="姓名">{{ detailData.name }}</el-descriptions-item>
          <el-descriptions-item label="部门">
            {{ detailData.department?.name || "-" }}
          </el-descriptions-item>
          <el-descriptions-item label="职级">{{ levelLabel(detailData.level) }}</el-descriptions-item>
          <el-descriptions-item label="入职时间">{{ formatDate(detailData.hireDate) }}</el-descriptions-item>
          <el-descriptions-item label="评级与工龄">{{ detailData.mentor || "-" }}</el-descriptions-item>
          <el-descriptions-item label="个人简介" :span="2">
            {{ detailData.bio || "暂无简介" }}
          </el-descriptions-item>
        </el-descriptions>

        <h4 class="font-bold mb-2">能力维度得分</h4>
        <div class="mb-4 space-y-2">
          <div
            v-for="ab in detailData.abilities"
            :key="ab.id"
            class="flex items-center justify-between gap-4"
          >
            <span class="w-24 text-sm">{{ ab.dimension }}</span>
            <el-progress
              :percentage="ab.score"
              :stroke-width="12"
              class="flex-1"
              :color="ab.score >= 90 ? '#67c23a' : ab.score >= 80 ? '#409eff' : '#e6a23c'"
            />
          </div>
        </div>

        <h4 class="font-bold mb-2">近期月度业绩</h4>
        <el-table :data="detailData.performances" size="small" border>
          <el-table-column prop="period" label="考核月" width="90" />
          <el-table-column prop="aum" label="AUM(万)" align="right" />
          <el-table-column prop="revenue" label="创收(万)" align="right" />
          <el-table-column prop="newCustomers" label="新增客户" align="center" />
          <el-table-column prop="targetRate" label="达成率%" align="right" />
        </el-table>
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { DeptAPI, ManagerAPI, type DepartmentTreeItem, type ManagerProfileItem } from "@/api/manager";

defineOptions({ name: "ManagerProfile" });

const loading = ref(false);
const tableData = ref<ManagerProfileItem[]>([]);
const total = ref(0);
const deptList = ref<DepartmentTreeItem[]>([]);
const monthList = ref<string[]>([]);

const queryParams = reactive({
  keyword: "",
  departmentId: "",
  level: "",
  month: "",
  page: 1,
  pageSize: 10,
});

const createVisible = ref(false);
const createForm = reactive({
  empNo: "",
  name: "",
  departmentId: "",
  level: "JUNIOR",
  phone: "",
  bio: "",
});

const abilityVisible = ref(false);
const currentManagerId = ref("");
const abilityForm = reactive({
  period: "2026-Q4",
  dimension: "沟通协调",
  score: 85,
  remark: "",
});

const detailVisible = ref(false);
const detailData = ref<ManagerProfileItem | null>(null);

function formatDate(val?: string) {
  if (!val) return "-";
  return String(val).slice(0, 10);
}

function levelLabel(level: string) {
  const map: Record<string, string> = {
    JUNIOR: "初级",
    INTERMEDIATE: "中级",
    SENIOR: "高级",
    EXPERT: "资深专家",
  };
  return map[level] || level;
}

function levelTagType(level: string) {
  const map: Record<string, any> = {
    JUNIOR: "info",
    INTERMEDIATE: "",
    SENIOR: "warning",
    EXPERT: "success",
  };
  return map[level] || "info";
}

async function fetchData() {
  loading.value = true;
  try {
    const res = await ManagerAPI.getPage({
      keyword: queryParams.keyword || undefined,
      departmentId: queryParams.departmentId || undefined,
      level: queryParams.level || undefined,
      month: queryParams.month || undefined,
      page: queryParams.page,
      pageSize: queryParams.pageSize,
    });
    tableData.value = res.list;
    total.value = res.total;
  } finally {
    loading.value = false;
  }
}

function handleQuery() {
  queryParams.page = 1;
  fetchData();
}

function resetQuery() {
  queryParams.keyword = "";
  queryParams.departmentId = "";
  queryParams.level = "";
  queryParams.month = monthList.value[0] || "";
  handleQuery();
}

function openCreateDialog() {
  Object.assign(createForm, {
    empNo: "",
    name: "",
    departmentId: deptList.value[0]?.id || "",
    level: "JUNIOR",
    phone: "",
    bio: "",
  });
  createVisible.value = true;
}

async function submitCreate() {
  if (!createForm.empNo || !createForm.name) {
    ElMessage.warning("请填写工号和姓名");
    return;
  }
  await ManagerAPI.create(createForm);
  ElMessage.success("创建成功");
  createVisible.value = false;
  fetchData();
}

function openAbilityDialog(row: ManagerProfileItem) {
  currentManagerId.value = row.id;
  abilityForm.score = 85;
  abilityForm.remark = "";
  abilityVisible.value = true;
}

async function submitAbility() {
  await ManagerAPI.upsertAbility(currentManagerId.value, abilityForm);
  ElMessage.success("评估分数已更新");
  abilityVisible.value = false;
  fetchData();
}

async function openDetailDrawer(id: string) {
  detailData.value = await ManagerAPI.getDetail(id);
  detailVisible.value = true;
}

async function handleDelete(row: ManagerProfileItem) {
  await ElMessageBox.confirm(`确认删除客户经理「${row.name}」吗？`, "提示", { type: "warning" });
  await ManagerAPI.remove(row.id);
  ElMessage.success("删除成功");
  fetchData();
}

onMounted(async () => {
  deptList.value = await DeptAPI.getFlat();
  monthList.value = (await ManagerAPI.getMonths()) || [];
  // 默认选中最新月份（与 WechatRpa 当月口径一致）
  queryParams.month = monthList.value[0] || "";
  await fetchData();
});
</script>
