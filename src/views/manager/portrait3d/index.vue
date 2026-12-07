<template>
  <div class="portrait-dashboard p-4">
    <!-- 顶部 KPI 概览卡片 -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
      <div class="kpi-card">
        <div class="kpi-label">客户经理队伍</div>
        <div class="kpi-value text-sky-400">{{ animatedKpi.managers }} <span class="text-sm">人</span></div>
        <div class="kpi-sub">在编持证上岗</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">团队管理资产 (AUM)</div>
        <div class="kpi-value text-emerald-400">{{ animatedKpi.aum.toLocaleString() }} <span class="text-sm">万</span></div>
        <div class="kpi-sub">最新考核周期汇总</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">累计创收贡献</div>
        <div class="kpi-value text-amber-400">{{ animatedKpi.revenue.toLocaleString() }} <span class="text-sm">万</span></div>
        <div class="kpi-sub">中收及息差贡献</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">客户资源池总量</div>
        <div class="kpi-value text-purple-400">
          {{ animatedKpi.customers }} <span class="text-sm">位</span>
        </div>
        <div class="kpi-sub">含公海待分配 {{ summary?.unassignedCustomers ?? 0 }} 位</div>
      </div>
    </div>

    <!-- 主视觉区：左列表 + 中Three.js 3D数字画像 + 右ECharts分析 -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <!-- 左侧：客户经理榜单 -->
      <div class="lg:col-span-3 panel-box p-4 flex flex-col">
        <div class="panel-title mb-3">客户经理综合能力榜</div>
        <div class="space-y-2 flex-1 overflow-y-auto max-h-[560px]">
          <div
            v-for="(m, idx) in summary?.managers || []"
            :key="m.id"
            class="manager-item"
            :class="{ 'is-active': selectedManager?.id === m.id }"
            @click="selectManager(m)"
          >
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="rank-badge" :class="'rank-' + (idx + 1)">{{ idx + 1 }}</span>
                <div>
                  <div class="font-bold text-sm text-slate-100">{{ m.name }}</div>
                  <div class="text-xs text-slate-400">{{ m.departmentName }} · {{ m.empNo }}</div>
                </div>
              </div>
              <div class="text-right">
                <div class="text-base font-bold text-cyan-400">{{ m.avgScore }}</div>
                <div class="text-[11px] text-slate-400">综合分</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 中间：Three.js 3D 能力水晶/数字孪生台 -->
      <div class="lg:col-span-5 panel-box p-4 flex flex-col relative min-h-[580px]">
        <div class="flex items-center justify-between mb-2 z-10">
          <div>
            <div class="panel-title">Three.js 三维能力数字孪生体</div>
            <div class="text-xs text-slate-400 mt-1">
              当前聚焦：
              <span class="text-cyan-300 font-semibold">{{ selectedManager?.name || "-" }}</span>
              （鼠标可拖拽 360° 旋转 / 滚轮缩放）
            </div>
          </div>
          <el-tag v-if="selectedManager" effect="dark" type="info">
            {{ selectedManager.level }}
          </el-tag>
        </div>

        <!-- Three.js WebGL 容器 -->
        <div ref="threeContainerRef" class="flex-1 w-full h-full min-h-[450px] rounded-lg overflow-hidden" />

        <!-- 底部悬浮维度分值标签 -->
        <div
          v-if="selectedManager"
          class="grid grid-cols-6 gap-2 mt-2 pt-2 border-t border-slate-700/60 text-center z-10"
        >
          <div v-for="ab in selectedManager.abilities" :key="ab.id" class="bg-slate-800/60 rounded py-1.5 px-1">
            <div class="text-[11px] text-slate-400 truncate">{{ ab.dimension }}</div>
            <div class="text-sm font-bold text-cyan-300 mt-0.5">{{ ab.score }}</div>
          </div>
        </div>
      </div>

      <!-- 右侧：ECharts 雷达图与业绩趋势 -->
      <div class="lg:col-span-4 flex flex-col gap-4">
        <div class="panel-box p-4 flex-1">
          <div class="panel-title mb-2">能力维度雷达对比（个人 vs 团队均值）</div>
          <div ref="radarChartRef" class="w-full h-[250px]" />
        </div>
        <div class="panel-box p-4 flex-1">
          <div class="panel-title mb-2">近 6 个月 AUM 与创收走势</div>
          <div ref="trendChartRef" class="w-full h-[250px]" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import * as echarts from "echarts";
import gsap from "gsap";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { ManagerAPI } from "@/api/manager";

defineOptions({ name: "ManagerPortrait3D" });

const summary = ref<any>(null);
const selectedManager = ref<any>(null);

const animatedKpi = reactive({
  managers: 0,
  aum: 0,
  revenue: 0,
  customers: 0,
});

const threeContainerRef = ref<HTMLElement>();
const radarChartRef = ref<HTMLElement>();
const trendChartRef = ref<HTMLElement>();

let radarChart: echarts.ECharts | null = null;
let trendChart: echarts.ECharts | null = null;

// Three.js 核心对象
let scene: THREE.Scene;
let camera: THREE.PerspectiveCamera;
let renderer: THREE.WebGLRenderer;
let controls: OrbitControls;
let animationFrameId = 0;
let crystalGroup: THREE.Group;
let abilityBars: THREE.Mesh[] = [];
let particleSystem: THREE.Points;

function initThree() {
  const container = threeContainerRef.value;
  if (!container) return;

  const width = container.clientWidth || 500;
  const height = container.clientHeight || 460;

  scene = new THREE.Scene();
  scene.background = new THREE.Color("#090f1d");
  scene.fog = new THREE.FogExp2("#090f1d", 0.045);

  camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
  camera.position.set(0, 4.2, 8.5);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 1.2;
  controls.maxPolarAngle = Math.PI / 2.05;

  // 光源
  const ambientLight = new THREE.AmbientLight(0x88ccff, 1.2);
  scene.add(ambientLight);
  const pointLight1 = new THREE.PointLight(0x00e5ff, 3.5, 25);
  pointLight1.position.set(4, 6, 4);
  scene.add(pointLight1);
  const pointLight2 = new THREE.PointLight(0x7c3aed, 2.5, 25);
  pointLight2.position.set(-4, 3, -4);
  scene.add(pointLight2);

  // 科技感网格底座
  const gridHelper = new THREE.GridHelper(12, 24, 0x0ea5e9, 0x1e293b);
  gridHelper.position.y = -1.2;
  scene.add(gridHelper);

  // 全息底座光环
  const ringGeo = new THREE.RingGeometry(2.4, 2.55, 64);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.7,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = -1.18;
  scene.add(ringMesh);

  // 能力数字孪生核心组
  crystalGroup = new THREE.Group();
  scene.add(crystalGroup);

  // 中心悬浮能量水晶
  const coreGeo = new THREE.OctahedronGeometry(0.95, 1);
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    metalness: 0.2,
    roughness: 0.15,
    wireframe: false,
    transparent: true,
    opacity: 0.85,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.position.y = 1.2;
  crystalGroup.add(coreMesh);

  const wireGeo = new THREE.OctahedronGeometry(1.18, 0);
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    wireframe: true,
    transparent: true,
    opacity: 0.45,
  });
  const wireMesh = new THREE.Mesh(wireGeo, wireMat);
  wireMesh.position.y = 1.2;
  crystalGroup.add(wireMesh);

  // 6 根环绕能力能量柱（对应六维能力：勤奋度、广度、深耕度、产出转化、协同协作、规范度）
  abilityBars = [];
  const barColors = [0x38bdf8, 0x34d399, 0xa78bfa, 0xfbbf24, 0xf472b6, 0x22d3ee];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const radius = 2.05;
    const geo = new THREE.CylinderGeometry(0.24, 0.32, 1, 6);
    const mat = new THREE.MeshStandardMaterial({
      color: barColors[i],
      emissive: barColors[i],
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.5,
      transparent: true,
      opacity: 0.9,
    });
    const bar = new THREE.Mesh(geo, mat);
    bar.position.set(Math.cos(angle) * radius, -1.2, Math.sin(angle) * radius);
    crystalGroup.add(bar);
    abilityBars.push(bar);
  }

  // 粒子星云
  const particleCount = 260;
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 10;
    positions[i * 3 + 1] = Math.random() * 5 - 1;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 10;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0x38bdf8,
    size: 0.06,
    transparent: true,
    opacity: 0.65,
  });
  particleSystem = new THREE.Points(pGeo, pMat);
  scene.add(particleSystem);

  const animate = () => {
    animationFrameId = requestAnimationFrame(animate);
    const time = Date.now() * 0.0015;
    coreMesh.rotation.y = time;
    wireMesh.rotation.y = -time * 0.7;
    coreMesh.position.y = 1.2 + Math.sin(time * 1.5) * 0.14;
    wireMesh.position.y = coreMesh.position.y;
    if (particleSystem) {
      particleSystem.rotation.y = time * 0.12;
    }
    controls.update();
    renderer.render(scene, camera);
  };
  animate();
}

function updateThreeBars(abilities: any[]) {
  if (!abilities || abilityBars.length === 0) return;
  abilities.slice(0, 6).forEach((ab, idx) => {
    const bar = abilityBars[idx];
    if (!bar) return;
    const targetHeight = Math.max(0.4, (ab.score / 100) * 3.2);
    gsap.to(bar.scale, {
      y: targetHeight,
      duration: 0.85,
      ease: "elastic.out(1, 0.6)",
    });
    gsap.to(bar.position, {
      y: -1.2 + targetHeight / 2,
      duration: 0.85,
      ease: "elastic.out(1, 0.6)",
    });
  });
}

function updateCharts(manager: any) {
  if (!manager || !summary.value) return;

  // 1. Radar chart
  if (radarChartRef.value) {
    if (!radarChart) radarChart = echarts.init(radarChartRef.value);
    const dimensions = (manager.abilities || []).map((a: any) => ({
      name: a.dimension,
      max: 100,
    }));
    const personalValues = (manager.abilities || []).map((a: any) => a.score);
    const teamAvgValues = (manager.abilities || []).map((a: any) => {
      const found = summary.value.avgAbilities?.find((x: any) => x.dimension === a.dimension);
      return found ? found.avgScore : 80;
    });

    radarChart.setOption({
      backgroundColor: "transparent",
      tooltip: { trigger: "item" },
      legend: {
        data: [manager.name, "团队均值"],
        bottom: 0,
        textStyle: { color: "#94a3b8", fontSize: 11 },
      },
      radar: {
        indicator: dimensions.length ? dimensions : [{ name: "综合", max: 100 }],
        radius: "62%",
        splitNumber: 4,
        axisName: { color: "#cbd5e1", fontSize: 11 },
        splitArea: { areaStyle: { color: ["rgba(14,165,233,0.05)", "rgba(14,165,233,0.1)"] } },
        splitLine: { lineStyle: { color: "rgba(148,163,184,0.2)" } },
      },
      series: [
        {
          type: "radar",
          data: [
            {
              value: personalValues,
              name: manager.name,
              areaStyle: { color: "rgba(56, 189, 248, 0.35)" },
              lineStyle: { color: "#38bdf8", width: 2 },
              itemStyle: { color: "#38bdf8" },
            },
            {
              value: teamAvgValues,
              name: "团队均值",
              areaStyle: { color: "rgba(167, 139, 250, 0.18)" },
              lineStyle: { color: "#a78bfa", type: "dashed" },
              itemStyle: { color: "#a78bfa" },
            },
          ],
        },
      ],
    });
  }

  // 2. Trend chart
  if (trendChartRef.value) {
    if (!trendChart) trendChart = echarts.init(trendChartRef.value);
    const perfs = manager.performances || [];
    trendChart.setOption({
      backgroundColor: "transparent",
      tooltip: { trigger: "axis" },
      legend: {
        data: ["AUM(万)", "创收(万)"],
        top: 0,
        textStyle: { color: "#94a3b8", fontSize: 11 },
      },
      grid: { top: 32, right: 42, bottom: 26, left: 48 },
      xAxis: {
        type: "category",
        data: perfs.map((p: any) => p.period),
        axisLabel: { color: "#94a3b8", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "AUM",
          nameTextStyle: { color: "#94a3b8", fontSize: 10 },
          axisLabel: { color: "#94a3b8", fontSize: 10 },
          splitLine: { lineStyle: { color: "rgba(148,163,184,0.12)" } },
        },
        {
          type: "value",
          name: "创收",
          nameTextStyle: { color: "#94a3b8", fontSize: 10 },
          axisLabel: { color: "#94a3b8", fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "AUM(万)",
          type: "bar",
          barWidth: 16,
          itemStyle: {
            borderRadius: [4, 4, 0, 0],
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "#38bdf8" },
              { offset: 1, color: "#0284c7" },
            ]),
          },
          data: perfs.map((p: any) => p.aum),
        },
        {
          name: "创收(万)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { color: "#34d399", width: 2.5 },
          itemStyle: { color: "#34d399" },
          data: perfs.map((p: any) => p.revenue),
        },
      ],
    });
  }
}

function selectManager(m: any) {
  selectedManager.value = m;
  updateThreeBars(m.abilities);
  updateCharts(m);
}

function handleResize() {
  radarChart?.resize();
  trendChart?.resize();
  if (threeContainerRef.value && renderer && camera) {
    const w = threeContainerRef.value.clientWidth;
    const h = threeContainerRef.value.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
}

onMounted(async () => {
  summary.value = await ManagerAPI.getSummary();
  gsap.to(animatedKpi, {
    managers: summary.value.totalManagers || 0,
    aum: summary.value.latestTotalAum || 0,
    revenue: summary.value.latestTotalRevenue || 0,
    customers: summary.value.totalCustomers || 0,
    duration: 1.2,
    roundProps: "managers,aum,revenue,customers",
  });

  await nextTick();
  initThree();

  if (summary.value.managers?.length > 0) {
    selectManager(summary.value.managers[0]);
  }
  window.addEventListener("resize", handleResize);
});

onBeforeUnmount(() => {
  window.removeEventListener("resize", handleResize);
  cancelAnimationFrame(animationFrameId);
  controls?.dispose();
  renderer?.dispose();
  radarChart?.dispose();
  trendChart?.dispose();
});
</script>

<style scoped lang="scss">
.portrait-dashboard {
  min-height: calc(100vh - 84px);
  color: #e2e8f0;
  background: radial-gradient(circle at top right, #0f172a, #060b16);
}

.kpi-card {
  padding: 16px 20px;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(56, 189, 248, 0.2);
  border-radius: 10px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.25);

  .kpi-label {
    font-size: 13px;
    color: #94a3b8;
  }

  .kpi-value {
    margin: 6px 0 4px;
    font-size: 26px;
    font-weight: 700;
  }

  .kpi-sub {
    font-size: 12px;
    color: #64748b;
  }
}

.panel-box {
  background: rgba(15, 23, 42, 0.75);
  border: 1px solid rgba(56, 189, 248, 0.18);
  border-radius: 10px;
}

.panel-title {
  font-size: 15px;
  font-weight: 600;
  color: #f1f5f9;
  padding-left: 10px;
  border-left: 3px solid #38bdf8;
}

.manager-item {
  padding: 10px 12px;
  cursor: pointer;
  background: rgba(30, 41, 59, 0.45);
  border: 1px solid transparent;
  border-radius: 8px;
  transition: all 0.2s;

  &:hover {
    background: rgba(30, 41, 59, 0.85);
    border-color: rgba(56, 189, 248, 0.4);
  }

  &.is-active {
    background: rgba(14, 165, 233, 0.18);
    border-color: #38bdf8;
  }
}

.rank-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  font-size: 12px;
  font-weight: bold;
  color: #fff;
  background: #475569;
  border-radius: 6px;

  &.rank-1 {
    background: linear-gradient(135deg, #f59e0b, #d97706);
  }
  &.rank-2 {
    background: linear-gradient(135deg, #94a3b8, #64748b);
  }
  &.rank-3 {
    background: linear-gradient(135deg, #b45309, #92400e);
  }
}
</style>
