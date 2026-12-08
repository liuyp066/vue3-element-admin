<template>
  <div class="aolong-entry">
    <div class="aolong-hero">
      <h1>钱塘版澳龙</h1>
      <p>政企数智经营看板</p>
    </div>

    <div class="aolong-grid">
      <div
        v-for="m in modules"
        :key="m.path"
        class="aolong-card"
        :class="{ 'aolong-card-wide': m.wide }"
        @click="router.push(m.path)"
      >
        <div class="aolong-card-top">
          <span class="aolong-icon">{{ m.icon }}</span>
          <span class="aolong-title">{{ m.title }}</span>
        </div>
        <p class="aolong-desc">{{ m.desc }}</p>
        <div v-if="m.tags?.length" class="aolong-tags">
          <span v-for="t in m.tags" :key="t" class="aolong-tag">{{ t }}</span>
        </div>
        <div class="aolong-enter">进入 →</div>
      </div>
    </div>

    <div class="bench-section">
      <div class="bench-head">
        <h2>🏆 近期标杆人员与高年化典型案例</h2>
        <span class="bench-sub">基于最新签约合同、政企积分与画像综合评分精选</span>
      </div>

      <div class="bench-grid">
        <div class="bench-panel">
          <div class="bench-panel-title">
            <span>🌟 标杆客户经理</span>
            <a class="bench-link" @click="router.push('/aolong/portrait')">查看全部画像 →</a>
          </div>
          <div class="bench-list">
            <div
              v-for="p in benchmarkPeople"
              :key="p.name"
              class="bench-item"
              @click="openManagerDialog(p.name)"
            >
              <div class="bench-item-top">
                <span class="bench-name">{{ p.name }} <small>· {{ p.branch }}</small></span>
                <span class="bench-badge">{{ p.badge }}</span>
              </div>
              <div class="bench-item-desc">{{ p.highlight }}</div>
            </div>
          </div>
        </div>

        <div class="bench-panel">
          <div class="bench-panel-title">
            <span>💎 高年化收入典型案例</span>
            <a class="bench-link" @click="router.push('/aolong/revenue')">穿透三级收入 →</a>
          </div>
          <div class="bench-list">
            <div
              v-for="c in benchmarkCases"
              :key="c.title"
              class="bench-item"
              @click="openCompanyDialog(c.customerName)"
            >
              <div class="bench-item-top">
                <span class="bench-name">{{ c.title }}</span>
                <span class="bench-amt">{{ c.amount }}</span>
              </div>
              <div class="bench-item-desc">{{ c.meta }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 首页客户经理画像弹窗（关闭仍留在首页） -->
    <el-dialog
      v-model="mgrDialogVisible"
      width="680px"
      append-to-body
      :title="activeManager ? `👤 ${activeManager.name} · 客户经理六维数字画像（${activeManager.branch}）` : '客户经理画像'"
    >
      <div v-if="mgrLoading" class="text-center text-slate-500 py-8">加载画像数据中...</div>
      <div v-else-if="activeManager" class="space-y-4">
        <div class="flex items-center justify-between p-3 rounded-xl bg-blue-50/70 border border-blue-100">
          <div>
            <div class="text-base font-bold text-slate-800">
              {{ activeManager.name }}
              <span class="text-xs font-normal text-slate-500 ml-1">{{ activeManager.branch }} · {{ activeManager.cap_tenure_group || '满180天' }}</span>
            </div>
            <div class="flex flex-wrap gap-1.5 mt-2">
              <span v-for="(t, i) in (activeManager.tags || []).slice(0, 5)" :key="i" class="px-2 py-0.5 rounded-full text-xs bg-white text-blue-700 border border-blue-200">{{ t }}</span>
            </div>
          </div>
          <div class="text-right">
            <div class="text-2xl font-bold text-blue-700">{{ activeManager.total }}<span class="text-xs font-normal ml-0.5">分</span></div>
            <div class="text-xs text-emerald-700 font-semibold">{{ activeManager.grade?.g }}级 · {{ activeManager.grade?.label }}</div>
          </div>
        </div>

        <div class="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
          <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <div class="text-base font-bold text-slate-800">{{ activeManager.visits }}</div>
            <div class="text-[11px] text-slate-500">走访</div>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <div class="text-base font-bold text-slate-800">{{ activeManager.customers }}</div>
            <div class="text-[11px] text-slate-500">客户</div>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <div class="text-base font-bold text-slate-800">{{ activeManager.lead_n }}</div>
            <div class="text-[11px] text-slate-500">线索</div>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <div class="text-base font-bold text-slate-800">{{ activeManager.contract_n }}</div>
            <div class="text-[11px] text-slate-500">合同</div>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <div class="text-base font-bold text-slate-800">{{ Math.round(activeManager.points_total || 0) }}</div>
            <div class="text-[11px] text-slate-500">积分</div>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <div class="text-base font-bold text-slate-800">{{ activeManager.daily }}</div>
            <div class="text-[11px] text-slate-500">日均</div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3 text-xs">
          <div v-for="(dn, idx) in mgrDimNames" :key="dn" class="flex items-center gap-2">
            <span class="w-16 text-slate-600">{{ dn }}</span>
            <div class="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div class="h-full bg-blue-600 rounded-full" :style="{ width: `${Math.min(100, Number(activeManager.scores?.[idx] || 0))}%` }"></div>
            </div>
            <span class="w-10 text-right font-semibold text-slate-700">{{ activeManager.scores?.[idx] ?? 0 }}</span>
          </div>
        </div>

        <div class="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
          {{ activeManager.comment }}
        </div>
      </div>
    </el-dialog>

    <!-- 首页企业全景明细弹窗（走访 / 商机 / 合同，关闭仍留在首页） -->
    <el-dialog
      v-model="custDialogVisible"
      width="780px"
      append-to-body
      :title="activeCompany ? `🏢 ${activeCompany.customer?.name || activeCompanyName} · 走访 / 商机 / 合同明细` : `🏢 ${activeCompanyName}`"
    >
      <div v-if="custLoading" class="text-center text-slate-500 py-8">加载企业明细中...</div>
      <div v-else-if="activeCompany" class="space-y-4">
        <div class="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
          地址：{{ activeCompany.customer?.address || "-" }} ｜ 走访 <b>{{ activeCompany.visits?.length || 0 }}</b> 次 ｜ 商机 <b>{{ activeCompany.clues?.length || 0 }}</b> 条 ｜ 合同 <b>{{ activeCompany.contracts?.length || 0 }}</b> 笔（合计 <b class="text-emerald-600">{{ (Number(activeCompany.contractTotal || 0) / 10000).toFixed(2) }} 万元</b>）
        </div>

        <div>
          <div class="font-bold text-xs text-slate-800 mb-2">📄 新签合同明细（{{ activeCompany.contracts?.length || 0 }}）</div>
          <el-table :data="activeCompany.contracts || []" size="small" border max-height="200">
            <el-table-column prop="contractName" label="合同名称" min-width="200" show-overflow-tooltip />
            <el-table-column prop="contractAmount" label="金额(元)" width="110" align="right">
              <template #default="{ row }">{{ Number(row.contractAmount || 0).toLocaleString() }}</template>
            </el-table-column>
            <el-table-column prop="archiveDate" label="归档日期" width="105">
              <template #default="{ row }">{{ String(row.archiveDate || "").slice(0, 10) || "-" }}</template>
            </el-table-column>
            <el-table-column prop="manager" label="客户经理" width="90" />
          </el-table>
        </div>

        <div>
          <div class="font-bold text-xs text-slate-800 mb-2">💡 商机线索（{{ activeCompany.clues?.length || 0 }}）</div>
          <el-table :data="(activeCompany.clues || []).slice(0, 10)" size="small" border max-height="180">
            <el-table-column prop="clueName" label="线索名称/概要" min-width="200" show-overflow-tooltip />
            <el-table-column prop="annualizedAmount" label="预计年化(元)" width="110" align="right">
              <template #default="{ row }">{{ Number(row.annualizedAmount || 0).toLocaleString() }}</template>
            </el-table-column>
            <el-table-column prop="clueStatus" label="状态" width="90" />
            <el-table-column prop="manager" label="创建人" width="85" />
          </el-table>
        </div>

        <div>
          <div class="font-bold text-xs text-slate-800 mb-2">👣 近期走访记录（{{ activeCompany.visits?.length || 0 }}）</div>
          <el-table :data="(activeCompany.visits || []).slice(0, 10)" size="small" border max-height="180">
            <el-table-column prop="visitDate" label="日期" width="105">
              <template #default="{ row }">{{ String(row.visitDate || row.visitTime || "").slice(0, 10) || "-" }}</template>
            </el-table-column>
            <el-table-column prop="manager" label="走访人" width="85" />
            <el-table-column prop="visitType" label="走访类型" width="100" />
            <el-table-column prop="visitContent" label="走访内容" min-width="200" show-overflow-tooltip />
          </el-table>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { ManagerAPI } from "@/api/manager";
import { ProfileAPI } from "@/api/profile";

defineOptions({ name: "Dashboard" });

const router = useRouter();
const mgrDimNames = ["勤奋度", "客户广度", "大客深耕", "商机产出", "协同协作", "计划走访"];
const mgrDialogVisible = ref(false);
const mgrLoading = ref(false);
const activeManager = ref<any>(null);
let cachedPeople: any[] | null = null;

async function openManagerDialog(name: string) {
  mgrDialogVisible.value = true;
  if (!cachedPeople) {
    mgrLoading.value = true;
    try {
      const res = await ManagerAPI.getWechatRpaPortrait();
      cachedPeople = res?.people || [];
    } catch {
      cachedPeople = [];
    } finally {
      mgrLoading.value = false;
    }
  }
  activeManager.value = (cachedPeople || []).find((p) => p.name === name) || null;
}

const custDialogVisible = ref(false);
const custLoading = ref(false);
const activeCompanyName = ref("");
const activeCompany = ref<any>(null);

async function openCompanyDialog(customerName: string) {
  activeCompanyName.value = customerName;
  custDialogVisible.value = true;
  custLoading.value = true;
  activeCompany.value = null;
  try {
    activeCompany.value = await ProfileAPI.getCustomerDetail(customerName);
  } catch {
    activeCompany.value = { customer: { name: customerName }, contracts: [], clues: [], visits: [], contractTotal: 0 };
  } finally {
    custLoading.value = false;
  }
}

interface EntryModule {
  path: string;
  icon: string;
  title: string;
  desc: string;
  /** 是否跨两列铺满整行 */
  wide?: boolean;
  /** 卡片内展示的清单标签 */
  tags?: string[];
}

const modules: EntryModule[] = [
  {
    path: "/aolong/space",
    icon: "🔍",
    title: "找空间",
    desc: "钱塘目标客户清单标签（15 个）",
    wide: true,
    tags: [
      "1. 双线超阈值",
      "2. 8月存量专线用户CP协同上门-CCPM派单",
      "3. 钱塘电路光改清单",
      "4. 8月普宽超流量",
      "5. 5年及以上专线双网渗透",
      "6. 火情AI目标客户",
      "7. 高套客情维系（可提值、新增挖掘）",
      "8. 客户关键人攻坚",
      "9. 数改清单+行业承包收入为0",
      "10. 党建下沉5.0专家走访大客户",
      "11. 中层挂钩走访",
      "12. 高价值互专分层分级走访目标客户",
      "13. 钱塘环境危废清单",
      "14. 工矿领域清单",
      "15. “园中园”“厂中厂”",
    ],
  },
  {
    path: "/aolong/funnel",
    icon: "🔻",
    title: "销售漏斗",
    desc: "走访数量、商机数量、走访热力图、走访时刻表、走访类型分布",
  },
  {
    path: "/aolong/touchpoint",
    icon: "📈",
    title: "触点效能",
    desc: "到月、到周、到人的产能趋势与产品结构",
  },
  {
    path: "/aolong/revenue",
    icon: "💰",
    title: "三级收入",
    desc: "支局级、包区级、客户级收入穿透",
  },
  {
    path: "/aolong/portrait",
    icon: "🧭",
    title: "画像对标",
    desc: "五星支局画像、三维客户经理画像、风格聚类与标杆预警",
  },
];

const benchmarkPeople = [
  {
    name: "刘平平",
    branch: "钱塘下沙政企支局",
    badge: "综合第 1 · 84.4分",
    highlight: "政企积分 53,009.6（全区第 1），走访 268 次、有效线索 52 条，四象限双高标杆核心代表。",
  },
  {
    name: "李红燕",
    branch: "钱塘江东西区政企支局",
    badge: "近期签约 573.7万",
    highlight: "9月以来新签合同 8 笔合计 573.7 万（含 11 月同上科技 500 万天翼云大单），政企积分 30,235.3。",
  },
  {
    name: "倪熠超",
    branch: "钱塘白杨政企支局",
    badge: "综合第 2 · 81.8分",
    highlight: "有效线索 87 条领跑全区，近期新签 4 笔 44.4 万（含云主机标杆项目），商机转化力突出。",
  },
];

const benchmarkCases = [
  {
    title: "金卡智能综合信息服务合同",
    customerName: "金卡智能集团股份有限公司",
    amount: "4,263万 + 1,450万",
    meta: "李爱迪 · 钱塘下沙大企业二支局 ｜ 龙头制造业大客深度绑定的年度标杆大单",
  },
  {
    title: "浙江湃启科技天翼云息壤智算 & 云主机",
    customerName: "浙江湃启科技有限公司",
    amount: "800万 + 770.9万",
    meta: "孙磊 · 钱塘下沙大企业一支局 ｜ 算力平台与云底座一体化交付标杆",
  },
  {
    title: "钱塘区政府办政务云及云安全服务租赁",
    customerName: "杭州市钱塘区人民政府办公室(杭州市钱塘区数据资源管理局)",
    amount: "500万（10月归档）",
    meta: "钱帆 · 钱塘江东政务支局 ｜ 政务云核心续扩标杆项目",
  },
];
</script>

<style scoped>
.aolong-entry {
  padding: 24px;
  min-height: calc(100vh - 84px);
  background: #f5f7fa;
  color: #1e293b;
}

.aolong-hero {
  background: linear-gradient(135deg, #1e40af 0%, #2563eb 60%, #3b82f6 100%);
  border-radius: 16px;
  padding: 32px 36px;
  margin-bottom: 24px;
  box-shadow: 0 8px 24px rgba(37, 99, 235, 0.18);
}

.aolong-hero h1 {
  margin: 0;
  font-size: 28px;
  font-weight: 700;
  color: #ffffff;
}

.aolong-hero p {
  margin: 8px 0 0;
  font-size: 14px;
  color: #dbeafe;
  letter-spacing: 1px;
}

.aolong-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 768px) {
  .aolong-grid {
    grid-template-columns: 1fr;
  }
}

.aolong-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 24px 22px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  min-height: 168px;
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease,
    border-color 0.18s ease;
}

.aolong-card:hover {
  transform: translateY(-4px);
  border-color: #bfdbfe;
  box-shadow: 0 12px 28px rgba(37, 99, 235, 0.16);
}

/* 最后一行单张卡片跨两列，与上方两张卡片左右对齐 */
.aolong-card-wide {
  grid-column: 1 / -1;
}

.aolong-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 4px 0 2px;
}

.aolong-tag {
  font-size: 12px;
  line-height: 1.5;
  padding: 4px 10px;
  border-radius: 999px;
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #dbeafe;
}

.aolong-card-top {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.aolong-icon {
  font-size: 24px;
  line-height: 1;
}

.aolong-title {
  font-size: 18px;
  font-weight: 700;
  color: #1e3a8a;
}

.aolong-desc {
  flex: 1;
  margin: 0;
  font-size: 13px;
  line-height: 1.8;
  color: #64748b;
}

.aolong-enter {
  margin-top: 14px;
  font-size: 13px;
  font-weight: 600;
  color: #2563eb;
}

.bench-section {
  margin-top: 24px;
}

.bench-head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.bench-head h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #1e3a8a;
}

.bench-sub {
  font-size: 12px;
  color: #64748b;
}

.bench-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 900px) {
  .bench-grid {
    grid-template-columns: 1fr;
  }
}

.bench-panel {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 22px 24px;
  display: flex;
  flex-direction: column;
}

.bench-panel-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 16px;
  font-weight: 700;
  color: #0f172a;
  margin-bottom: 16px;
}

.bench-link {
  font-size: 13px;
  font-weight: 600;
  color: #2563eb;
  cursor: pointer;
}

.bench-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
  flex: 1;
}

.bench-item {
  flex: 1;
  padding: 16px 18px;
  min-height: 84px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  justify-content: center;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.bench-item:hover {
  border-color: #93c5fd;
  background: #eff6ff;
}

.bench-item-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
}

.bench-name {
  font-size: 15px;
  font-weight: 700;
  color: #1e293b;
}

.bench-name small {
  font-weight: 400;
  color: #64748b;
}

.bench-badge {
  font-size: 12px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 999px;
  background: #dcfce7;
  color: #15803d;
  white-space: nowrap;
}

.bench-amt {
  font-size: 13px;
  font-weight: 700;
  color: #1d4ed8;
  white-space: nowrap;
}

.bench-item-desc {
  font-size: 13px;
  line-height: 1.6;
  color: #475569;
}
</style>
