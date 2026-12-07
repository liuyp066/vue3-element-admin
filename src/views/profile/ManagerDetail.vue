<template>
  <el-dialog
    :model-value="true"
    @update:model-value="$emit('close')"
    :title="`${manager.name} 客户经理画像详情`"
    width="900px"
    top="5vh"
  >
    <!-- 头部：综合等级卡 -->
    <div class="flex items-center gap-6 mb-6">
      <div
        class="grade-circle"
        :class="`grade-${manager.grade?.g}`"
      >
        <div class="grade-letter">{{ manager.grade?.g }}</div>
        <div class="grade-label">{{ manager.grade?.label }}</div>
      </div>
      <div class="flex-1">
        <h3 class="text-xl font-bold">{{ manager.name }} · {{ manager.branch }}</h3>
        <p class="text-gray-500 text-sm mt-1">{{ manager.summary_one_liner }}</p>
        <div class="flex gap-4 mt-3 text-sm">
          <span>📅 活跃 <b>{{ manager.days }}</b> 天</span>
          <span>🚶 走访 <b>{{ manager.visits }}</b> 次</span>
          <span>👥 覆盖 <b>{{ manager.customers }}</b> 家</span>
          <span>🔄 日均 <b>{{ manager.daily }}</b> 次</span>
          <span>📈 重复率 <b>{{ (manager.repeat * 100).toFixed(0) }}%</b></span>
        </div>
      </div>
    </div>

    <!-- 六维雷达图 -->
    <el-row :gutter="16" class="mb-6">
      <el-col :span="14">
        <el-card shadow="never">
          <template #header><b>六维能力雷达图</b></template>
          <div ref="radarRef" style="height: 340px" />
        </el-card>
      </el-col>
      <el-col :span="10">
        <el-card shadow="never" class="h-full">
          <template #header><b>优势与短板</b></template>
          <div class="mb-4">
            <div class="text-green-600 font-bold mb-2">✨ 核心优势</div>
            <div v-for="s in manager.strengths" :key="s.dim" class="mb-2 text-sm">
              <div class="font-semibold">{{ s.dim }}（{{ s.score }}分）</div>
              <div class="text-gray-600">{{ s.desc }}</div>
            </div>
          </div>
          <div>
            <div class="text-orange-500 font-bold mb-2">⚠️ 重点提升</div>
            <div v-for="w in manager.weaknesses" :key="w.dim" class="mb-2 text-sm">
              <div class="font-semibold">{{ w.dim }}（{{ w.score }}分）</div>
              <div class="text-gray-600">{{ w.desc }}</div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 标签 & 详情 -->
    <el-card shadow="never" class="mb-4">
      <template #header><b>个人画像标签</b></template>
      <div class="flex flex-wrap gap-2">
        <el-tag
          v-for="(t, i) in manager.tags_detail"
          :key="i"
          :type="t.cls === 'good' ? 'success' : t.cls === 'hot' ? 'danger' : undefined"
          effect="light"
        >
          {{ t.name }}：{{ t.val }}
        </el-tag>
      </div>
      <div class="mt-4 text-sm text-gray-700">
        <b>综合评语：</b>{{ manager.comment }}
      </div>
    </el-card>

    <!-- 标签页：走访/线索/合同 -->
    <el-tabs v-model="activeTab">
      <el-tab-pane label="走访明细" name="visits">
        <el-table v-if="detailData?.visits?.length" :data="detailData.visits" size="small" border>
          <el-table-column prop="visitDate" label="日期" width="110" />
          <el-table-column prop="customerName" label="客户" min-width="180" />
          <el-table-column prop="visitType" label="类型" width="110" />
          <el-table-column prop="isCoop" label="协同" width="60" />
          <el-table-column prop="visitContent" label="走访内容" show-overflow-tooltip />
        </el-table>
        <div v-else class="text-gray-400 text-center py-4">暂无走访记录</div>
      </el-tab-pane>
      <el-tab-pane label="商机/线索" name="clues">
        <el-table v-if="detailData?.clues?.length" :data="detailData.clues" size="small" border>
          <el-table-column prop="clueName" label="线索名称" min-width="160" />
          <el-table-column prop="clueType" label="类型" width="110" />
          <el-table-column prop="clueStatus" label="状态" width="100" />
          <el-table-column prop="customerName" label="客户" min-width="160" />
          <el-table-column prop="annualizedAmount" label="年化(元)" width="110" align="right">
            <template #default="{ row }">{{ row.annualizedAmount?.toLocaleString() }}</template>
          </el-table-column>
        </el-table>
        <div v-else class="text-gray-400 text-center py-4">暂无线索记录</div>
      </el-tab-pane>
      <el-tab-pane label="新签合同" name="contracts">
        <el-table v-if="detailData?.contracts?.length" :data="detailData.contracts" size="small" border>
          <el-table-column prop="contractNo" label="合同编号" width="180" />
          <el-table-column prop="customerName" label="客户" min-width="180" />
          <el-table-column prop="contractType" label="类型" width="100" />
          <el-table-column prop="archiveDate" label="归档日期" width="110" />
          <el-table-column prop="contractAmount" label="金额(元)" width="110" align="right">
            <template #default="{ row }">{{ row.contractAmount?.toLocaleString() }}</template>
          </el-table-column>
        </el-table>
        <div v-else class="text-gray-400 text-center py-4">暂无合同记录</div>
      </el-tab-pane>
    </el-tabs>
  </el-dialog>
</template>

<script setup lang="ts">
import * as echarts from "echarts";
import { ProfileAPI } from "@/api/profile";

const props = defineProps<{ manager: any; portrait: any }>();
defineEmits(["close"]);

const activeTab = ref("visits");
const radarRef = ref<HTMLDivElement>();
let chart: any = null;
const detailData = ref<any>(null);

onMounted(async () => {
  // 加载完整详情
  try {
    detailData.value = await ProfileAPI.getManagerDetail(props.manager.name);
  } catch {}

  // 画雷达图
  const dom = radarRef.value;
  if (!dom) return;
  chart = echarts.init(dom);
  const scores = props.manager.scores_map || {};
  const option = {
    tooltip: {},
    radar: {
      indicator: [
        { name: "勤奋度", max: 100 },
        { name: "拓展广度", max: 100 },
        { name: "深耕度", max: 100 },
        { name: "产出力", max: 100 },
        { name: "协作力", max: 100 },
        { name: "规范度", max: 100 },
      ],
      shape: "polygon",
      splitNumber: 4,
      axisName: { color: "#666", fontSize: 12 },
    },
    series: [{
      type: "radar",
      data: [{
        value: [scores.qinfen, scores.guangdu, scores.shengeng, scores.chanchan, scores.xiezuo, scores.guifan],
        name: props.manager.name,
        areaStyle: { opacity: 0.3 },
        lineStyle: { width: 2 },
        itemStyle: { color: "#409eff" },
      }],
    }],
  };
  chart.setOption(option);
  const ro = new ResizeObserver(() => chart?.resize());
  ro.observe(dom);
});

onBeforeUnmount(() => { chart?.dispose(); });
</script>

<style scoped>
.grade-circle {
  width: 90px; height: 90px; border-radius: 50%;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  color: #fff; font-weight: bold; flex-shrink: 0;
}
.grade-A { background: linear-gradient(135deg, #67c23a, #85ce61); }
.grade-B { background: linear-gradient(135deg, #409eff, #66b1ff); }
.grade-C { background: linear-gradient(135deg, #e6a23c, #ebb563); }
.grade-D { background: linear-gradient(135deg, #f56c6c, #f78989); }
.grade-letter { font-size: 32px; line-height: 1; }
.grade-label { font-size: 12px; margin-top: 4px; }
</style>
