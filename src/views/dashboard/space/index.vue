<template>
  <div class="space-page">
    <div class="space-hero">
      <div class="space-hero-top">
        <div>
          <h1>🔍 找空间</h1>
          <p>
            钱塘目标客户清单标签（15 个
            <template v-if="summary"> · 共 {{ summary.totalCustomers }} 户目标客户</template>）
          </p>
        </div>
        <div v-if="summary" class="space-hero-badges">
          <span class="hero-pill">按 VIP 号实时匹配走访与商机</span>
        </div>
      </div>
    </div>

    <div class="space-tabs">
      <button
        v-for="(cat, idx) in categories"
        :key="cat.name"
        type="button"
        class="space-tab"
        :class="{ active: idx === activeIndex }"
        @click="selectCategory(idx)"
      >
        <span class="space-tab-no">{{ cat.no }}</span>
        <span class="space-tab-name">{{ cat.name }}</span>
        <span class="space-tab-count">{{ cat.items.length }}</span>
      </button>
    </div>

    <div class="space-cat">
      <div class="space-cat-head">
        <span class="space-cat-no">{{ currentCat.no }}</span>
        <h2>{{ currentCat.name }}</h2>
        <span class="space-cat-count">{{ currentCat.items.length }} 个清单（点击任意卡片查看目标客户明细）</span>
      </div>

      <div class="space-items">
        <div
          v-for="it in currentCat.items"
          :key="it.no"
          class="space-item"
          :class="{ selected: selectedTagNo === it.no }"
          @click="selectTag(it.no)"
        >
          <div class="space-item-title">
            <span class="space-item-no">{{ it.no }}</span>
            <span class="space-item-name">{{ it.title }}</span>
            <span class="space-item-action">
              {{ selectedTagNo === it.no ? "当前查看" : "查看明细 →" }}
            </span>
          </div>

          <div v-if="tagStatMap[it.no]" class="space-item-stats">
            <div class="stat-box">
              <div class="stat-val">{{ tagStatMap[it.no].total }}</div>
              <div class="stat-lbl">目标客户</div>
              <div class="stat-sub">
                经理 {{ tagStatMap[it.no].managerCnt }} · 智企 {{ tagStatMap[it.no].zhiqiCnt }} · 无触点 {{ tagStatMap[it.no].wuchudianCnt }}
              </div>
            </div>
            <div class="stat-box visit">
              <div class="stat-val">{{ tagStatMap[it.no].visitedCustomers }} 户</div>
              <div class="stat-lbl">VIP匹配已走访</div>
              <div class="stat-sub">
                累计走访 {{ tagStatMap[it.no].totalVisits }} 次 · 未匹配 {{ tagStatMap[it.no].unmatchedCustomers }} 户
              </div>
            </div>
            <div class="stat-box clue">
              <div class="stat-val">{{ tagStatMap[it.no].clueCount }} 条</div>
              <div class="stat-lbl">VIP匹配商机</div>
              <div class="stat-sub">
                {{ tagStatMap[it.no].clueCustomers }} 户 · ¥{{ formatAmount(tagStatMap[it.no].clueAmount) }}
              </div>
            </div>
          </div>
          <div v-else class="space-item-body">
            {{ loadingSummary ? "正在加载统计数据..." : "暂无数据" }}
          </div>
        </div>
      </div>
    </div>

    <!-- 目标客户明细表 -->
    <div v-if="selectedTagNo" class="space-detail-card">
      <div class="detail-head">
        <div class="detail-title">
          <span class="space-item-no">{{ selectedTagNo }}</span>
          <span>{{ selectedTagTitle }}</span>
          <el-tag size="small" type="primary" effect="plain">共 {{ customerTotal }} 户</el-tag>
          <template v-if="matchStats">
            <el-tag
              v-if="matchStats.vipUnmatched > 0"
              size="small"
              type="warning"
              :effect="filters.matchedFilter === 'vip_unmatched' ? 'dark' : 'plain'"
              class="clickable-tag"
              @click="toggleMatchFilter('vip_unmatched')"
            >
              VIP未匹配 {{ matchStats.vipUnmatched }}
            </el-tag>
            <el-tag
              v-if="matchStats.noVip > 0"
              size="small"
              type="danger"
              :effect="filters.matchedFilter === 'no_vip' ? 'dark' : 'plain'"
              class="clickable-tag"
              @click="toggleMatchFilter('no_vip')"
            >
              无VIP号 {{ matchStats.noVip }}
            </el-tag>
          </template>
        </div>

        <div class="detail-filters">
          <el-select
            v-model="filters.sheetType"
            placeholder="全部来源"
            clearable
            size="small"
            style="width: 120px"
            @change="onFilterChange"
          >
            <el-option label="客户经理" value="客户经理" />
            <el-option label="智企" value="智企" />
            <el-option label="无触点" value="无触点" />
          </el-select>

          <el-select
            v-model="filters.branch"
            placeholder="全部支局"
            clearable
            filterable
            size="small"
            style="width: 165px"
            @change="onFilterChange"
          >
            <el-option v-for="b in branches" :key="b" :label="b" :value="b" />
          </el-select>

          <el-select
            v-model="filters.matchedFilter"
            placeholder="匹配状态"
            clearable
            size="small"
            style="width: 155px"
            @change="onFilterChange"
          >
            <el-option label="仅看已走访" value="visited" />
            <el-option label="仅看有商机" value="has_clue" />
            <el-option label="未匹配（含无VIP）" value="unmatched" />
            <el-option label="有VIP未匹配" value="vip_unmatched" />
            <el-option label="无VIP号" value="no_vip" />
            <el-option label="仅看未走访" value="unvisited" />
          </el-select>

          <el-input
            v-model="filters.keyword"
            placeholder="搜索客户名 / VIP号 / 经理"
            clearable
            size="small"
            style="width: 210px"
            @keyup.enter="onFilterChange"
            @clear="onFilterChange"
          />
          <el-button type="primary" size="small" @click="onFilterChange">查询</el-button>
        </div>
      </div>

      <el-table
        v-loading="loadingCustomers"
        :data="customerList"
        stripe
        border
        size="small"
        style="width: 100%"
        empty-text="当前筛选条件下暂无目标客户"
      >
        <el-table-column prop="sheetType" label="来源" width="84" align="center">
          <template #default="{ row }">
            <el-tag
              size="small"
              :type="row.sheetType === '客户经理' ? 'primary' : row.sheetType === '智企' ? 'success' : 'info'"
            >
              {{ row.sheetType }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="客户名称" min-width="210" show-overflow-tooltip>
          <template #default="{ row }">
            <div class="cell-cust">{{ row.customerName }}</div>
            <div class="cell-sub">{{ row.branch || "-" }} · {{ row.manager || "未匹配经理" }}</div>
          </template>
        </el-table-column>

        <el-table-column label="VIP 号" width="150">
          <template #default="{ row }">
            <div v-if="row.vip1" class="vip-code">{{ row.vip1 }}</div>
            <div v-if="row.vip2" class="vip-code vip2">{{ row.vip2 }}</div>
            <span v-if="!row.vip1 && !row.vip2" class="text-danger">无VIP号</span>
          </template>
        </el-table-column>

        <el-table-column label="匹配状态" width="115" align="center">
          <template #default="{ row }">
            <template v-if="row.matchStatus === 'matched'">
              <el-tag type="success" size="small">已匹配</el-tag>
              <div class="cell-sub">
                {{ row.visitCount > 0 && row.clueCount > 0 ? "走访+商机" : row.visitCount > 0 ? "仅走访" : "仅商机" }}
              </div>
            </template>
            <template v-else-if="row.matchStatus === 'no_vip'">
              <el-tag type="danger" size="small" effect="plain">无VIP号</el-tag>
              <div class="cell-sub">无法按VIP匹配</div>
            </template>
            <template v-else>
              <el-tag type="warning" size="small" effect="plain">VIP未匹配</el-tag>
              <div class="cell-sub">无走访/商机</div>
            </template>
          </template>
        </el-table-column>

        <el-table-column label="标签内容 / 编码" min-width="190">
          <template #default="{ row }">
            <div class="tag-val">{{ row.tagValue || "-" }}</div>
            <div v-if="row.extraInfo" class="extra-list">
              <span v-for="(val, key) in row.extraInfo" :key="key" class="extra-chip">
                {{ val }}
              </span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="走访次数 (VIP匹配)" width="175" align="center">
          <template #default="{ row }">
            <template v-if="row.visitCount > 0">
              <el-tag type="success" size="small" effect="dark">{{ row.visitCount }} 次</el-tag>
              <div v-if="row.lastVisitDate" class="cell-sub">最近 {{ row.lastVisitDate }}</div>
            </template>
            <el-tag v-else :type="row.matchStatus === 'no_vip' ? 'danger' : 'warning'" size="small" effect="plain">
              {{ row.matchStatus === "no_vip" ? "无VIP号" : "未匹配 (0次)" }}
            </el-tag>
            <div
              v-if="row.excelVisitDate || row.excelVisitInfo"
              class="excel-fallback"
              :title="[row.excelVisitDate, row.excelVisitInfo].filter(Boolean).join(' ')"
            >
              原表：{{ [row.excelVisitDate, row.excelVisitInfo].filter(Boolean).join(" ") }}
            </div>
          </template>
        </el-table-column>

        <el-table-column label="商机 (VIP匹配)" min-width="230">
          <template #default="{ row }">
            <template v-if="row.clueCount > 0">
              <div class="clue-summary">
                <el-tag type="warning" size="small" effect="dark">{{ row.clueCount }} 条商机</el-tag>
                <span class="clue-amt">年化 ¥{{ formatAmount(row.clueAmount) }}</span>
              </div>
              <div class="clue-items">
                <div v-for="(c, idx) in row.clues.slice(0, 2)" :key="idx" class="clue-line" :title="c.clueName">
                  • {{ c.clueName }}（{{ c.clueStatus }}，¥{{ formatAmount(c.annualizedAmount) }}）
                </div>
                <el-popover v-if="row.clues.length > 2" placement="left" :width="420" trigger="hover">
                  <template #reference>
                    <span class="clue-more">查看全部 {{ row.clues.length }} 条商机</span>
                  </template>
                  <div class="clue-pop">
                    <div v-for="(c, idx) in row.clues" :key="idx" class="clue-pop-item">
                      <div><b>{{ c.clueName }}</b></div>
                      <div class="cell-sub">
                        {{ c.clueId }} · {{ c.clueStatus }} · 经理 {{ c.manager }} · 年化 ¥{{ formatAmount(c.annualizedAmount) }} · {{ c.clueTime }}
                      </div>
                    </div>
                  </div>
                </el-popover>
              </div>
            </template>
            <span v-else class="text-muted">
              {{ row.matchStatus === "no_vip" ? "无VIP号，未匹配商机" : "VIP未匹配到商机" }}
            </span>
            <div v-if="row.excelClueInfo" class="excel-fallback" :title="row.excelClueInfo">
              原表：{{ row.excelClueInfo }}
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div class="detail-pager">
        <el-pagination
          v-model:current-page="page"
          v-model:page-size="pageSize"
          :total="customerTotal"
          :page-sizes="[15, 20, 50]"
          layout="total, sizes, prev, pager, next"
          small
          @current-change="loadCustomers"
          @size-change="onFilterChange"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import {
  SpaceAPI,
  type SpaceCustomerItem,
  type SpaceMatchStats,
  type SpaceSummaryRes,
  type SpaceTagSummary,
} from "@/api/space";

defineOptions({ name: "AoLongSpace" });

interface SpaceItem {
  no: number;
  title: string;
}

interface SpaceCategory {
  no: string;
  name: string;
  items: SpaceItem[];
}

const categories: SpaceCategory[] = [
  {
    no: "01",
    name: "双线",
    items: [
      { no: 1, title: "双线超阈值" },
      { no: 2, title: "四季度存量专线用户CP协同上门-CCPM派单" },
      { no: 3, title: "钱塘电路光改清单" },
      { no: 4, title: "8月普宽超流量" },
    ],
  },
  {
    no: "02",
    name: "双网",
    items: [
      { no: 5, title: "5年及以上专线双网渗透" },
      { no: 6, title: "火情AI目标客户" },
    ],
  },
  {
    no: "03",
    name: "C网+高套",
    items: [
      { no: 7, title: "高套客情维系（可提值、新增挖掘）" },
      { no: 8, title: "客户关键人攻坚" },
    ],
  },
  {
    no: "04",
    name: "蓝海客户",
    items: [{ no: 9, title: "数改清单+行业承包收入为0" }],
  },
  {
    no: "05",
    name: "2026年党建5.0活动",
    items: [
      { no: 10, title: "党建下沉5.0专家走访大客户" },
      { no: 11, title: "中层挂钩走访" },
      { no: 12, title: "高价值互专分层分级走访目标客户" },
    ],
  },
  {
    no: "06",
    name: "专项行动",
    items: [
      { no: 13, title: "钱塘环境危废清单" },
      { no: 14, title: "工矿领域清单" },
      { no: 15, title: "“园中园”“厂中厂”" },
    ],
  },
];

const activeIndex = ref(0);
const currentCat = computed(() => categories[activeIndex.value] || categories[0]);

const loadingSummary = ref(false);
const summary = ref<SpaceSummaryRes | null>(null);
const branches = computed(() => summary.value?.branches || []);
const tagStatMap = computed<Record<number, SpaceTagSummary>>(() => {
  const map: Record<number, SpaceTagSummary> = {};
  for (const t of summary.value?.tags || []) {
    map[t.tagNo] = t;
  }
  return map;
});

const selectedTagNo = ref<number>(1);
const selectedTagTitle = computed(() => {
  for (const cat of categories) {
    const found = cat.items.find((it) => it.no === selectedTagNo.value);
    if (found) return found.title;
  }
  return "";
});

const filters = reactive({
  sheetType: "",
  branch: "",
  matchedFilter: "",
  keyword: "",
});
const page = ref(1);
const pageSize = ref(15);
const loadingCustomers = ref(false);
const customerTotal = ref(0);
const matchStats = ref<SpaceMatchStats | null>(null);
const customerList = ref<SpaceCustomerItem[]>([]);

function formatAmount(v: number) {
  if (!v) return "0";
  return Number(v).toLocaleString("zh-CN", { maximumFractionDigits: 2 });
}

function selectCategory(idx: number) {
  activeIndex.value = idx;
  const first = categories[idx]?.items?.[0];
  if (first) {
    selectTag(first.no);
  }
}

function selectTag(tagNo: number) {
  selectedTagNo.value = tagNo;
  page.value = 1;
  loadCustomers();
}

function onFilterChange() {
  page.value = 1;
  loadCustomers();
}

function toggleMatchFilter(val: string) {
  filters.matchedFilter = filters.matchedFilter === val ? "" : val;
  onFilterChange();
}

async function loadSummary() {
  loadingSummary.value = true;
  try {
    summary.value = await SpaceAPI.getSummary();
  } finally {
    loadingSummary.value = false;
  }
}

async function loadCustomers() {
  if (!selectedTagNo.value) return;
  loadingCustomers.value = true;
  try {
    const res = await SpaceAPI.getCustomers({
      tagNo: selectedTagNo.value,
      sheetType: filters.sheetType || undefined,
      branch: filters.branch || undefined,
      matchedFilter: filters.matchedFilter || undefined,
      keyword: filters.keyword || undefined,
      page: page.value,
      pageSize: pageSize.value,
    });
    customerTotal.value = res.total;
    matchStats.value = res.matchStats || null;
    customerList.value = res.items;
  } finally {
    loadingCustomers.value = false;
  }
}

onMounted(() => {
  loadSummary();
  loadCustomers();
});
</script>

<style scoped>
.space-page {
  padding: 24px;
  min-height: calc(100vh - 84px);
  background: #f5f7fa;
  color: #1e293b;
}

.space-hero {
  background: linear-gradient(135deg, #1e40af 0%, #2563eb 60%, #3b82f6 100%);
  border-radius: 16px;
  padding: 24px 32px;
  margin-bottom: 20px;
  box-shadow: 0 8px 24px rgba(37, 99, 235, 0.18);
}

.space-hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.space-hero h1 {
  margin: 0;
  font-size: 26px;
  font-weight: 700;
  color: #ffffff;
}

.space-hero p {
  margin: 8px 0 0;
  font-size: 14px;
  color: #dbeafe;
  letter-spacing: 0.5px;
}

.hero-pill {
  display: inline-block;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 600;
}

.space-tabs {
  display: flex;
  align-items: stretch;
  gap: 10px;
  margin-bottom: 20px;
}

.space-tab {
  flex: 1 1 0;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 12px 10px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  color: #475569;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.space-tab:hover {
  border-color: #bfdbfe;
  color: #2563eb;
}

.space-tab.active {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.24);
}

.space-tab-no {
  font-size: 11px;
  font-weight: 700;
  opacity: 0.75;
}

.space-tab-count {
  font-size: 11px;
  font-weight: 700;
  padding: 0 6px;
  border-radius: 999px;
  background: #eff6ff;
  color: #2563eb;
}

.space-tab.active .space-tab-count {
  background: rgba(255, 255, 255, 0.24);
  color: #ffffff;
}

.space-cat {
  margin-bottom: 22px;
}

.space-cat-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  padding-left: 12px;
  border-left: 4px solid #2563eb;
}

.space-cat-no {
  font-size: 12px;
  font-weight: 700;
  color: #ffffff;
  background: #2563eb;
  border-radius: 6px;
  padding: 2px 7px;
}

.space-cat-head h2 {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: #1e3a8a;
}

.space-cat-count {
  font-size: 12px;
  color: #64748b;
}

.space-items {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

@media (max-width: 900px) {
  .space-items {
    grid-template-columns: 1fr;
  }
}

.space-item {
  background: #ffffff;
  border: 1.5px solid #e2e8f0;
  border-radius: 12px;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  cursor: pointer;
  transition: border-color 0.16s ease, box-shadow 0.16s ease, transform 0.16s ease;
}

.space-item:hover {
  border-color: #93c5fd;
  box-shadow: 0 6px 18px rgba(37, 99, 235, 0.08);
}

.space-item.selected {
  border-color: #2563eb;
  box-shadow: 0 8px 20px rgba(37, 99, 235, 0.14);
}

.space-item-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: #1e293b;
  line-height: 1.5;
}

.space-item-name {
  flex: 1;
}

.space-item-action {
  font-size: 12px;
  font-weight: 600;
  color: #2563eb;
  white-space: nowrap;
}

.space-item-no {
  flex-shrink: 0;
  min-width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #eff6ff;
  color: #2563eb;
  font-size: 12px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.space-item-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.stat-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 10px 12px;
}

.stat-box.visit {
  background: #f0fdf4;
  border-color: #bbf7d0;
}

.stat-box.clue {
  background: #fffbeb;
  border-color: #fde68a;
}

.stat-val {
  font-size: 18px;
  font-weight: 700;
  color: #0f172a;
}

.stat-box.visit .stat-val {
  color: #15803d;
}

.stat-box.clue .stat-val {
  color: #b45309;
}

.stat-lbl {
  font-size: 12px;
  font-weight: 600;
  color: #475569;
  margin-top: 2px;
}

.stat-sub {
  font-size: 11px;
  color: #64748b;
  margin-top: 3px;
}

.space-item-body {
  min-height: 82px;
  border: 1px dashed #cbd5e1;
  border-radius: 10px;
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12.5px;
  color: #94a3b8;
}

.space-detail-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 18px 20px;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.04);
}

.detail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.detail-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 700;
  color: #0f172a;
}

.detail-filters {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.cell-cust {
  font-weight: 600;
  color: #0f172a;
}

.cell-sub {
  font-size: 11.5px;
  color: #64748b;
  margin-top: 2px;
}

.vip-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  color: #1e40af;
  font-weight: 600;
}

.vip-code.vip2 {
  color: #475569;
  font-weight: 400;
}

.tag-val {
  font-size: 12.5px;
  color: #1e293b;
}

.extra-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}

.extra-chip {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 4px;
  background: #f1f5f9;
  color: #475569;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.clue-summary {
  display: flex;
  align-items: center;
  gap: 8px;
}

.clue-amt {
  font-size: 12px;
  font-weight: 600;
  color: #b45309;
}

.clue-items {
  margin-top: 4px;
}

.clue-line {
  font-size: 11.5px;
  color: #334155;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 340px;
}

.clue-more {
  font-size: 11.5px;
  color: #2563eb;
  cursor: pointer;
  text-decoration: underline;
}

.clue-pop-item {
  padding: 6px 0;
  border-bottom: 1px dashed #e2e8f0;
  font-size: 12px;
}

.clue-pop-item:last-child {
  border-bottom: none;
}

.text-muted {
  color: #94a3b8;
  font-size: 12px;
}

.text-danger {
  color: #dc2626;
  font-size: 12px;
  font-weight: 600;
}

.clickable-tag {
  cursor: pointer;
}

.excel-fallback {
  margin-top: 4px;
  font-size: 11px;
  color: #64748b;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 4px;
  padding: 2px 6px;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 240px;
}

.detail-pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
}
</style>
