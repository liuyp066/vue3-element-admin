<template>
  <div class="app-container">
    <el-card shadow="never" class="mb-4">
      <el-form :inline="true" :model="queryParams" class="flex flex-wrap gap-2">
        <el-form-item label="客户/企业名称">
          <el-input
            v-model="queryParams.keyword"
            placeholder="姓名 / 公司 / 手机"
            clearable
            style="width: 200px"
            @keyup.enter="handleQuery"
          />
        </el-form-item>
        <el-form-item label="客户层级">
          <el-select v-model="queryParams.tier" placeholder="全部层级" clearable style="width: 150px">
            <el-option label="标准客户" value="STANDARD" />
            <el-option label="贵宾 VIP" value="VIP" />
            <el-option label="私人银行" value="PRIVATE_BANK" />
          </el-select>
        </el-form-item>
        <el-form-item label="资源池筛选">
          <el-switch
            v-model="poolOnly"
            active-text="仅看公海未分配"
            inactive-text="全部"
            @change="handleQuery"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleQuery">查询</el-button>
          <el-button type="success" @click="openCreateDialog">+ 录入客户</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never">
      <el-table v-loading="loading" :data="tableData" border stripe>
        <el-table-column prop="name" label="客户姓名" width="130" />
        <el-table-column prop="company" label="所属企业" min-width="180" />
        <el-table-column prop="phone" label="联系方式" width="130" />
        <el-table-column label="客户层级" width="120">
          <template #default="{ row }">
            <el-tag :type="row.tier === 'PRIVATE_BANK' ? 'danger' : row.tier === 'VIP' ? 'warning' : 'info'">
              {{ tierLabel(row.tier) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="aum" label="资产规模(万)" width="120" align="right">
          <template #default="{ row }">
            {{ row.aum?.toLocaleString() }}
          </template>
        </el-table-column>
        <el-table-column label="归属客户经理" width="140">
          <template #default="{ row }">
            <el-tag v-if="row.manager" type="success">{{ row.manager.name }} ({{ row.manager.empNo }})</el-tag>
            <el-tag v-else type="info">公海待分配</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openAssignDialog(row)">分配 / 划转</el-button>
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

    <!-- 新增客户弹窗 -->
    <el-dialog v-model="createVisible" title="录入客户资源" width="460px">
      <el-form :model="createForm" label-width="90px">
        <el-form-item label="客户姓名" required>
          <el-input v-model="createForm.name" />
        </el-form-item>
        <el-form-item label="所属企业">
          <el-input v-model="createForm.company" />
        </el-form-item>
        <el-form-item label="联系方式">
          <el-input v-model="createForm.phone" />
        </el-form-item>
        <el-form-item label="客户层级">
          <el-select v-model="createForm.tier" style="width: 100%">
            <el-option label="标准客户" value="STANDARD" />
            <el-option label="贵宾 VIP" value="VIP" />
            <el-option label="私人银行" value="PRIVATE_BANK" />
          </el-select>
        </el-form-item>
        <el-form-item label="资产规模(万)">
          <el-input-number v-model="createForm.aum" :min="0" style="width: 100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" @click="submitCreate">确定</el-button>
      </template>
    </el-dialog>

    <!-- 分配弹窗 -->
    <el-dialog v-model="assignVisible" title="分配客户给客户经理" width="420px">
      <el-form label-width="100px">
        <el-form-item label="目标客户">
          <strong>{{ currentCustomer?.name }}</strong>
        </el-form-item>
        <el-form-item label="指派客户经理">
          <el-select v-model="selectedManagerId" clearable placeholder="留空则退回公海" style="width: 100%">
            <el-option
              v-for="m in managerList"
              :key="m.id"
              :label="`${m.name} (${m.empNo})`"
              :value="m.id"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="assignVisible = false">取消</el-button>
        <el-button type="primary" @click="submitAssign">确认分配</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { CustomerAPI, ManagerAPI, type CustomerItem, type ManagerProfileItem } from "@/api/manager";

defineOptions({ name: "CustomerResource" });

const loading = ref(false);
const tableData = ref<CustomerItem[]>([]);
const total = ref(0);
const poolOnly = ref(false);
const managerList = ref<ManagerProfileItem[]>([]);

const queryParams = reactive({
  keyword: "",
  tier: "",
  page: 1,
  pageSize: 10,
});

const createVisible = ref(false);
const createForm = reactive({
  name: "",
  company: "",
  phone: "",
  tier: "STANDARD",
  aum: 100,
});

const assignVisible = ref(false);
const currentCustomer = ref<CustomerItem | null>(null);
const selectedManagerId = ref<string | null>(null);

function tierLabel(tier: string) {
  const map: Record<string, string> = {
    STANDARD: "标准客户",
    VIP: "贵宾 VIP",
    PRIVATE_BANK: "私人银行",
  };
  return map[tier] || tier;
}

async function fetchData() {
  loading.value = true;
  try {
    const res = await CustomerAPI.getPage({
      keyword: queryParams.keyword || undefined,
      tier: queryParams.tier || undefined,
      poolOnly: poolOnly.value ? "true" : undefined,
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

function openCreateDialog() {
  Object.assign(createForm, { name: "", company: "", phone: "", tier: "STANDARD", aum: 100 });
  createVisible.value = true;
}

async function submitCreate() {
  if (!createForm.name) return ElMessage.warning("请输入客户姓名");
  await CustomerAPI.create(createForm);
  ElMessage.success("录入成功");
  createVisible.value = false;
  fetchData();
}

function openAssignDialog(row: CustomerItem) {
  currentCustomer.value = row;
  selectedManagerId.value = row.managerId || null;
  assignVisible.value = true;
}

async function submitAssign() {
  if (!currentCustomer.value) return;
  await CustomerAPI.assign(currentCustomer.value.id, selectedManagerId.value || null);
  ElMessage.success("分配成功");
  assignVisible.value = false;
  fetchData();
}

async function handleDelete(row: CustomerItem) {
  await ElMessageBox.confirm(`确认删除客户「${row.name}」吗？`, "提示", { type: "warning" });
  await CustomerAPI.remove(row.id);
  ElMessage.success("删除成功");
  fetchData();
}

onMounted(async () => {
  const mRes = await ManagerAPI.getPage({ page: 1, pageSize: 100 });
  managerList.value = mRes.list;
  await fetchData();
});
</script>
