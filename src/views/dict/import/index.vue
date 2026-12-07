<template>
  <div class="app-container p-4 space-y-4">
    <!-- 顶部栏 -->
    <div class="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
      <div>
        <div class="flex items-center gap-2">
          <span class="text-lg font-bold text-slate-800">📤 智能数据导入中心</span>
          <el-tag type="primary" size="small" effect="light">支持全部 9 类 Excel 自动识别</el-tag>
          <el-tag type="warning" size="small" effect="plain">仅管理员可见</el-tag>
        </div>
        <div class="text-xs text-slate-500 mt-1">
          支持一次拖入多个 Excel 文件，系统自动解析 Sheet 与列头识别目标数据库表，确认无误后一键增量去重/覆盖入库并自动刷新看板快照。
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <div class="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
          <span>导入后自动重算快照</span>
          <el-switch v-model="autoRecalc" size="small" />
        </div>
        <el-button type="primary" plain :loading="recalcLoading" @click="handleManualRecalc">
          🔄 立即重算全量看板快照
        </el-button>
        <el-button :loading="overviewLoading" @click="loadOverview">刷新状态</el-button>
      </div>
    </div>

    <!-- 第一步：多文件拖拽上传区 -->
    <div class="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
      <div class="flex items-center justify-between mb-3">
        <div class="font-bold text-slate-800 text-sm">步骤 1：上传 Excel 文件（自动识别预览，暂不写库）</div>
        <div class="text-xs text-slate-500">支持：走访 / 线索 / 合同 / 积分 / 工业企业 / 客户级分月收入 / 政企基本面 / 包区表 / 澳龙案例库</div>
      </div>
      <el-upload
        drag
        multiple
        action="#"
        :auto-upload="false"
        :show-file-list="false"
        accept=".xlsx,.xls"
        :on-change="handleFileAdded"
        class="import-dragger"
      >
        <div class="py-4">
          <div class="text-3xl mb-2">📂</div>
          <div class="text-sm font-semibold text-slate-700">
            将 Excel 文件拖拽到此处，或 <span class="text-blue-600">点击选择文件</span>（支持多选批量排队）
          </div>
          <div class="text-xs text-slate-400 mt-1">
            推荐使用标准 .xlsx 格式 · 上传后先展示识别目标表与前 5 行样本，核对无误后再写入 PostgreSQL
          </div>
        </div>
      </el-upload>
    </div>

    <!-- 第二步：自动识别预览队列 -->
    <div v-if="queue.length" class="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div class="flex items-center gap-2">
          <span class="font-bold text-slate-800 text-sm">步骤 2：识别结果预览与确认导入</span>
          <el-tag size="small" type="info">共 {{ queue.length }} 个文件</el-tag>
          <el-tag v-if="pendingReadyCount > 0" size="small" type="success">待导入 {{ pendingReadyCount }} 个</el-tag>
        </div>
        <div class="flex items-center gap-2">
          <el-button
            type="primary"
            :disabled="pendingReadyCount === 0 || batchImporting"
            :loading="batchImporting"
            @click="handleImportAll"
          >
            🚀 一键导入全部已识别文件 ({{ pendingReadyCount }})
          </el-button>
          <el-button :disabled="batchImporting" @click="queue = []">清空队列</el-button>
        </div>
      </div>

      <el-table :data="queue" border stripe size="small" style="width: 100%">
        <el-table-column label="文件名" min-width="210" show-overflow-tooltip>
          <template #default="{ row }">
            <div class="font-semibold text-slate-800">{{ row.filename }}</div>
            <div class="text-[11px] text-slate-400">
              Sheets: {{ (row.sheetNames || []).slice(0, 4).join("、") || "-" }}
              <span v-if="(row.sheetNames || []).length > 4"> 等 {{ row.sheetNames.length }} 个</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="识别类型（支持手动改选兜底）" min-width="225">
          <template #default="{ row }">
            <div v-if="row.status === 'analyzing'" class="text-xs text-blue-600">正在识别表头与 Sheet...</div>
            <div v-else class="flex items-center gap-1.5">
              <el-select
                v-model="row.selectedType"
                size="small"
                placeholder="请手动选择目标表"
                style="width: 185px"
                :disabled="row.status === 'importing' || row.status === 'done'"
                @change="onManualTypeChange(row)"
              >
                <el-option
                  v-for="t in supportedTypes"
                  :key="t.type"
                  :label="t.label"
                  :value="t.type"
                />
              </el-select>
              <el-tag
                v-if="row.confidence === 'high' && row.selectedType === row.detectedType"
                type="success"
                size="small"
                effect="plain"
              >
                自动识别
              </el-tag>
              <el-tag
                v-else-if="row.selectedType"
                type="warning"
                size="small"
                effect="plain"
              >
                手动指定
              </el-tag>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="目标数据库表" min-width="170" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="font-mono text-xs text-sky-700">{{ row.targetTables || "-" }}</span>
          </template>
        </el-table-column>

        <el-table-column label="入库方式" width="90" align="center">
          <template #default="{ row }">
            <el-tag
              v-if="row.importMode"
              size="small"
              :type="row.importMode === '增量去重' ? 'success' : 'warning'"
              effect="light"
            >
              {{ row.importMode }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="预计行数" width="85" align="right">
          <template #default="{ row }">
            <span class="font-semibold">{{ row.rowCount?.toLocaleString?.() ?? "-" }}</span>
          </template>
        </el-table-column>

        <el-table-column label="状态 / 导入结果" min-width="200">
          <template #default="{ row }">
            <span v-if="row.status === 'analyzing'" class="text-xs text-blue-600">解析预览中...</span>
            <span v-else-if="row.status === 'ready'" class="text-xs text-slate-600">
              {{ row.selectedType ? "已就绪，点击确认导入" : "未自动识别，请先在左侧选择目标表" }}
            </span>
            <span v-else-if="row.status === 'importing'" class="text-xs text-blue-600 font-semibold">
              ⏳ 正在写入数据库...
            </span>
            <span v-else-if="row.status === 'done'" class="text-xs text-emerald-700 font-semibold">
              ✅ {{ row.resultMessage }}
            </span>
            <span v-else-if="row.status === 'error'" class="text-xs text-rose-600 font-semibold">
              ❌ {{ row.resultMessage }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="165" align="center" fixed="right">
          <template #default="{ row, $index }">
            <el-button
              v-if="row.sampleRows?.length"
              link
              type="primary"
              size="small"
              @click="openSampleDialog(row)"
            >
              样本
            </el-button>
            <el-button
              v-if="row.status === 'ready' || row.status === 'error'"
              type="primary"
              size="small"
              :disabled="!row.selectedType || batchImporting"
              @click="handleImportSingle(row)"
            >
              确认导入
            </el-button>
            <el-button
              v-if="row.status !== 'importing'"
              link
              type="danger"
              size="small"
              @click="queue.splice($index, 1)"
            >
              移除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <!-- 各业务表当前实时行数卡片 -->
    <div class="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
      <div class="flex items-center justify-between mb-3">
        <div class="font-bold text-slate-800 text-sm">📊 PostgreSQL 业务表实时数据概览（9 大源表）</div>
        <span class="text-xs text-slate-400">每次导入完成后自动刷新实时行数</span>
      </div>
      <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <div
          v-for="tb in tableStats"
          :key="tb.type"
          class="rounded-lg border border-slate-200 bg-slate-50/70 p-3 hover:border-blue-300 transition"
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-slate-700">{{ tb.label }}</span>
            <span class="text-[10px] font-mono text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded">{{ tb.type }}</span>
          </div>
          <div class="text-xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
            {{ Number(tb.count || 0).toLocaleString() }}
          </div>
          <div class="text-[11px] text-slate-500 mt-0.5 truncate" :title="tb.table">{{ tb.sub }}</div>
        </div>
      </div>
    </div>

    <!-- 历史导入日志表 -->
    <div class="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
      <div class="flex items-center justify-between mb-3">
        <div class="font-bold text-slate-800 text-sm">🧾 历史导入日志（最近 50 条）</div>
        <span class="text-xs text-slate-400">记录每次上传的操作人、目标表、新增/更新/跳过数与耗时</span>
      </div>
      <el-table :data="importLogs" border stripe size="small" max-height="360">
        <el-table-column label="导入时间" width="155">
          <template #default="{ row }">{{ fmtDateTime(row.created_at) }}</template>
        </el-table-column>
        <el-table-column prop="operator_name" label="操作人" width="100" show-overflow-tooltip />
        <el-table-column prop="filename" label="文件名" min-width="200" show-overflow-tooltip />
        <el-table-column prop="type_label" label="数据类型" width="155" show-overflow-tooltip />
        <el-table-column label="目标表" min-width="150" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="font-mono text-xs text-sky-700">{{ row.target_tables }}</span>
          </template>
        </el-table-column>
        <el-table-column label="新增 / 更新 / 跳过" width="145" align="center">
          <template #default="{ row }">
            <span class="text-emerald-700 font-semibold">+{{ row.inserted_rows }}</span>
            <span class="text-slate-300 mx-1">/</span>
            <span class="text-blue-600 font-semibold">~{{ row.updated_rows }}</span>
            <span class="text-slate-300 mx-1">/</span>
            <span class="text-slate-500">{{ row.skipped_rows }}</span>
          </template>
        </el-table-column>
        <el-table-column label="耗时" width="75" align="right">
          <template #default="{ row }">{{ ((row.duration_ms || 0) / 1000).toFixed(1) }}s</template>
        </el-table-column>
        <el-table-column label="状态" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 'success' ? 'success' : 'danger'" size="small">
              {{ row.status === "success" ? "成功" : "失败" }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="message" label="结果说明" min-width="200" show-overflow-tooltip />
      </el-table>
    </div>

    <!-- 样本预览弹窗 -->
    <el-dialog v-model="sampleDialogVisible" :title="`数据样本预览：${sampleItem?.filename || ''}`" width="820px">
      <div v-if="sampleItem" class="space-y-3">
        <div class="text-xs text-slate-600 flex flex-wrap gap-3">
          <span><b>识别类型：</b>{{ sampleItem.typeLabel }}</span>
          <span><b>命中 Sheet：</b>{{ (sampleItem.matchedSheets || []).join("、") }}</span>
          <span><b>预计总行数：</b>{{ sampleItem.rowCount }}</span>
        </div>
        <el-table :data="sampleItem.sampleRows || []" border stripe size="small" max-height="320">
          <el-table-column
            v-for="col in sampleItem.sampleHeaders || []"
            :key="col"
            :prop="col"
            :label="col"
            min-width="110"
            show-overflow-tooltip
          />
        </el-table>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { ElMessage } from "element-plus";
import type { UploadFile } from "element-plus";
import { ProfileAPI } from "@/api/profile";

defineOptions({ name: "DictDataImport" });

interface QueueItem {
  uid: string;
  file: File;
  filename: string;
  status: "analyzing" | "ready" | "importing" | "done" | "error";
  sheetNames: string[];
  matchedSheets: string[];
  detectedType: string | null;
  selectedType: string;
  confidence: string;
  typeLabel: string;
  targetTables: string;
  importMode: string;
  rowCount: number;
  sampleHeaders: string[];
  sampleRows: Record<string, any>[];
  resultMessage: string;
}

const autoRecalc = ref(true);
const overviewLoading = ref(false);
const recalcLoading = ref(false);
const batchImporting = ref(false);

const tableStats = ref<any[]>([]);
const importLogs = ref<any[]>([]);
const supportedTypes = ref<any[]>([]);
const queue = ref<QueueItem[]>([]);

const sampleDialogVisible = ref(false);
const sampleItem = ref<QueueItem | null>(null);

const pendingReadyCount = computed(
  () => queue.value.filter((q) => (q.status === "ready" || q.status === "error") && !!q.selectedType).length,
);

async function loadOverview() {
  overviewLoading.value = true;
  try {
    const res = await ProfileAPI.getImportOverview();
    tableStats.value = res?.tables || [];
    importLogs.value = res?.logs || [];
    if (res?.supportedTypes?.length) supportedTypes.value = res.supportedTypes;
  } catch (e: any) {
    ElMessage.error(e?.message || "加载数据导入概览失败");
  } finally {
    overviewLoading.value = false;
  }
}

async function handleFileAdded(uploadFile: UploadFile) {
  const raw = uploadFile.raw;
  if (!raw) return;
  const item: QueueItem = {
    uid: String(uploadFile.uid || Date.now() + Math.random()),
    file: raw,
    filename: raw.name,
    status: "analyzing",
    sheetNames: [],
    matchedSheets: [],
    detectedType: null,
    selectedType: "",
    confidence: "none",
    typeLabel: "正在识别...",
    targetTables: "-",
    importMode: "",
    rowCount: 0,
    sampleHeaders: [],
    sampleRows: [],
    resultMessage: "",
  };
  queue.value.push(item);

  try {
    const res = await ProfileAPI.previewImportFile(raw);
    if (res?.supportedTypes?.length) supportedTypes.value = res.supportedTypes;
    item.filename = res.filename || raw.name;
    item.sheetNames = res.sheetNames || [];
    item.matchedSheets = res.matchedSheets || [];
    item.detectedType = res.detectedType || null;
    item.selectedType = res.detectedType || "";
    item.confidence = res.confidence || "none";
    item.typeLabel = res.typeLabel || "";
    item.targetTables = res.targetTables || "-";
    item.importMode = res.importMode || "";
    item.rowCount = res.rowCount || 0;
    item.sampleHeaders = res.sampleHeaders || [];
    item.sampleRows = res.sampleRows || [];
    item.status = "ready";
  } catch (e: any) {
    item.status = "error";
    item.resultMessage = e?.message || "文件预览解析失败";
  }
}

function onManualTypeChange(row: QueueItem) {
  const hit = supportedTypes.value.find((t) => t.type === row.selectedType);
  if (hit) {
    row.typeLabel = hit.label;
    row.targetTables = hit.targetTables;
    row.importMode = hit.importMode;
  }
}

function openSampleDialog(row: QueueItem) {
  sampleItem.value = row;
  sampleDialogVisible.value = true;
}

async function handleImportSingle(row: QueueItem, recalcOverride?: boolean) {
  if (!row.selectedType) {
    ElMessage.warning("请先选择目标数据类型");
    return;
  }
  row.status = "importing";
  row.resultMessage = "";
  const doRecalc = recalcOverride !== undefined ? recalcOverride : autoRecalc.value;
  try {
    const res = await ProfileAPI.executeImportFile(row.file, row.selectedType, doRecalc);
    if (res?.status === "ok") {
      row.status = "done";
      row.resultMessage = res.message + (res.recalculated ? "（已刷新看板快照）" : "");
      ElMessage.success(`${row.filename} 导入成功`);
      await loadOverview();
    } else {
      row.status = "error";
      row.resultMessage = res?.message || "导入失败";
      ElMessage.error(row.resultMessage);
    }
  } catch (e: any) {
    row.status = "error";
    row.resultMessage = e?.message || "导入请求异常";
  }
}

async function handleImportAll() {
  const targets = queue.value.filter((q) => (q.status === "ready" || q.status === "error") && !!q.selectedType);
  if (!targets.length) return;
  batchImporting.value = true;
  let successCount = 0;
  try {
    for (let i = 0; i < targets.length; i++) {
      // 批量导入时仅在最后一个文件或全部完成后统一重算一次，提速明显
      await handleImportSingle(targets[i], false);
      if (targets[i].status === "done") successCount++;
    }
    if (successCount > 0 && autoRecalc.value) {
      await handleManualRecalc();
    }
  } finally {
    batchImporting.value = false;
  }
}

async function handleManualRecalc() {
  recalcLoading.value = true;
  try {
    await ProfileAPI.calculate({});
    ElMessage.success("全量看板画像快照重算完成");
    await loadOverview();
  } catch (e: any) {
    ElMessage.error(e?.message || "重算快照失败");
  } finally {
    recalcLoading.value = false;
  }
}

function fmtDateTime(val: any) {
  if (!val) return "-";
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

onMounted(() => {
  void loadOverview();
});
</script>

<style scoped>
.import-dragger :deep(.el-upload-dragger) {
  width: 100%;
  border: 2px dashed #cbd5e1;
  border-radius: 10px;
  background: #f8fafc;
  transition: all 0.2s;
}
.import-dragger :deep(.el-upload-dragger:hover) {
  border-color: #2563eb;
  background: #eff6ff;
}
</style>
