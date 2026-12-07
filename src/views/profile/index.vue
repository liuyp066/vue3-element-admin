<template>
  <div class="app-container">
    <!-- 顶部操作栏 -->
    <el-card shadow="never" class="mb-4">
      <div class="flex flex-wrap items-center gap-4">
        <h2 class="text-xl font-bold">客户经理智能画像系统</h2>
        <div class="flex-1" />
        <el-button :loading="calculating" type="primary" @click="handleCalculate">
          🔄 重新计算画像
        </el-button>
        <el-upload :auto-upload="false" :show-file-list="false" :on-change="handleFileUpload" accept=".xlsx,.xls">
          <el-button type="success">📥 导入 Excel</el-button>
        </el-upload>
        <el-button :loading="calculating" @click="handleRecalcWithFilter">
          ⚙️ 按筛选条件重算
        </el-button>
      </div>
    </el-card>

    <!-- 筛选栏 -->
    <el-card shadow="never" class="mb-4">
      <el-form :inline="true" :model="queryParams" class="flex flex-wrap gap-2">
        <el-form-item label="支局">
          <el-select v-model="queryParams.branch" placeholder="全部支局" clearable style="width: 180px">
            <el-option v-for="b in branches" :key="b" :label="b" :value="b" />
          </el-select>
        </el-form-item>
        <el-form-item label="等级">
          <el-select v-model="queryParams.grade" placeholder="全部等级" clearable style="width: 140px">
            <el-option label="A 综合优秀" value="A" />
            <el-option label="B 综合良好" value="B" />
            <el-option label="C 综合中等" value="C" />
            <el-option label="D 待提升" value="D" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input v-model="queryParams.keyword" placeholder="姓名" clearable style="width: 180px" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleQuery">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 统计卡片 -->
    <el-row :gutter="16" class="mb-4">
      <el-col :span="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-num">{{ stats.visitRecords?.toLocaleString() || 0 }}</div>
          <div class="stat-label">走访总记录</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-num">{{ stats.clueRecords?.toLocaleString() || 0 }}</div>
          <div class="stat-label">商机/线索数</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-num">{{ stats.contractRecords?.toLocaleString() || 0 }}</div>
          <div class="stat-label">新签合同数</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-num">{{ filteredManagers.length }}</div>
          <div class="stat-label">画像经理数</div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 画像列表 -->
    <el-card shadow="never">
      <el-table v-loading="loading" :data="filteredManagers" border stripe>
        <el-table-column label="等级" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="gradeTagType(row.grade)" effect="dark" size="large">{{ row.grade?.g }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="name" label="姓名" width="110" />
        <el-table-column prop="branch" label="支局" width="140" />
        <el-table-column prop="total" label="综合分" width="90" align="right">
          <template #default="{ row }">
            <span class="font-bold" :style="{ color: scoreColor(row.total) }">{{ row.total?.toFixed(1) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="六维评分" min-width="300">
          <template #default="{ row }">
            <div class="flex gap-2 text-xs">
              <span class="dim">勤奋{{ row.scores_map?.qinfen }}</span>
              <span class="dim">广度{{ row.scores_map?.guangdu }}</span>
              <span class="dim">深耕{{ row.scores_map?.shengeng }}</span>
              <span class="dim">产出{{ row.scores_map?.chanchan }}</span>
              <span class="dim">协作{{ row.scores_map?.xiezuo }}</span>
              <span class="dim">规范{{ row.scores_map?.guifan }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="visits" label="走访" width="70" align="right" />
        <el-table-column prop="leadN" label="线索" width="70" align="right" />
        <el-table-column prop="contractN" label="合同" width="70" align="right" />
        <el-table-column prop="leadAmount" label="线索额(万)" width="100" align="right">
          <template #default="{ row }">{{ (row.leadAmount / 10000).toFixed(1) }}</template>
        </el-table-column>
        <el-table-column label="标签" min-width="200">
          <template #default="{ row }">
            <div class="flex flex-wrap gap-1">
              <el-tag v-for="t in (row.tags || []).slice(0, 5)" :key="t" size="small" effect="plain">{{ t }}</el-tag>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row)">画像详情</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 经理详情弹窗 -->
    <ManagerDetail v-if="detailVisible" :manager="currentManager" :portrait="portrait" @close="detailVisible = false" />
  </div>
</template>

<script setup lang="ts">
import { ProfileAPI } from "@/api/profile";
import ManagerDetail from "./ManagerDetail.vue";

defineOptions({ name: "ProfilePortrait" });

const loading = ref(false);
const calculating = ref(false);
const stats = ref<any>({});
const portrait = ref<any>({ people: [] });
const branches = ref<string[]>([]);

const queryParams = reactive({
  branch: "",
  grade: "",
  keyword: "",
});

const detailVisible = ref(false);
const currentManager = ref<any>(null);

const filteredManagers = computed(() => {
  let list = portrait.value.people || [];
  if (queryParams.branch) list = list.filter((p: any) => p.branch === queryParams.branch);
  if (queryParams.grade) list = list.filter((p: any) => p.grade?.g === queryParams.grade);
  if (queryParams.keyword) list = list.filter((p: any) => p.name?.includes(queryParams.keyword));
  return list;
});

function gradeTagType(g: string) {
  return ({ A: "success", B: "", C: "warning", D: "danger" } as any)[g] || "info";
}
function scoreColor(s: number) {
  if (s >= 70) return "#67c23a";
  if (s >= 55) return "#409eff";
  if (s >= 40) return "#e6a23c";
  return "#f56c6c";
}

async function fetchAll() {
  loading.value = true;
  try {
    const [p, s, b] = await Promise.all([
      ProfileAPI.getPortrait().catch(() => ({ people: [] })),
      ProfileAPI.getStats().catch(() => ({})),
      ProfileAPI.getBranches().catch(() => []),
    ]);
    portrait.value = p;
    stats.value = s;
    branches.value = b;
  } finally {
    loading.value = false;
  }
}

async function handleCalculate() {
  calculating.value = true;
  try {
    ElMessage.info("开始计算画像...");
    await ProfileAPI.calculate({});
    ElMessage.success("画像计算完成");
    await fetchAll();
  } finally {
    calculating.value = false;
  }
}

async function handleRecalcWithFilter() {
  calculating.value = true;
  try {
    ElMessage.info("按筛选条件重算画像...");
    await ProfileAPI.calculate({ branch: queryParams.branch });
    ElMessage.success("重算完成");
    await fetchAll();
  } finally {
    calculating.value = false;
  }
}

async function handleFileUpload(file: any) {
  try {
    ElMessage.info(`导入 ${file.name}...`);
    const res = (await ProfileAPI.uploadFile(file.raw || file)) as any;
    ElMessage.success(`${res.type || res.status} 导入成功：新增 ${res.inserted} 条，跳过 ${res.skipped} 条`);
    if (res.recalculated) ElMessage.success("画像已自动重算");
    await fetchAll();
  } catch (e: any) {
    ElMessage.error(`导入失败：${e?.message || e}`);
  }
}

function handleQuery() {}
function resetQuery() {
  queryParams.branch = "";
  queryParams.grade = "";
  queryParams.keyword = "";
}

function openDetail(row: any) {
  currentManager.value = row;
  detailVisible.value = true;
}

onMounted(fetchAll);
</script>

<style scoped>
.stat-card { text-align: center; }
.stat-num { font-size: 28px; font-weight: bold; color: #409eff; }
.stat-label { color: #999; font-size: 13px; margin-top: 4px; }
.dim { display: inline-block; padding: 2px 6px; background: #f0f2f5; border-radius: 4px; }
</style>
