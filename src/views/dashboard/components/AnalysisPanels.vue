<template>
  <div id="tab-profile">
    <div
      v-if="loading"
      class="mb-4 px-4 py-2.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-sm flex items-center justify-between"
    >
      <span>⏳ 正在从 PostgreSQL 加载客户经理画像数据...</span>
    </div>
    <div
      v-if="loadError"
      class="mb-4 px-4 py-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center justify-between"
    >
      <span>⚠️ 数据加载失败：{{ loadError }}</span>
      <el-button size="small" type="primary" @click="loadPortraitData">重新加载</el-button>
    </div>

    <!-- 顶部 Hero 区域 -->
    <div class="profile-hero">
      <h1>
        <span>📈</span>
        <span>钱塘版澳龙数据分析</span>
        <span class="hero-badge">本地数据库</span>
      </h1>
      <div class="meta flex-wrap justify-between items-center">
        <div class="flex flex-wrap items-center gap-4">
          <span>
            数据周期：<b>{{ group.start || "--" }}</b> 至 <b>{{ group.end || "--" }}</b>
          </span>
          <span>数据来源：<b>本地数据库(PostgreSQL)</b></span>
          <span>
            分析对象：<b>{{ group.branches || 0 }} 支局 · {{ group.people || 0 }} 名客户经理 · {{ group.customers || 0 }} 家客户</b>
          </span>
        </div>
        <div v-if="show('funnel')" class="flex items-center gap-2 bg-white/15 px-3 py-1 rounded-lg border border-white/25">
          <span class="text-xs text-white font-medium">📅 月份筛选：</span>
          <el-select
            v-model="funnelMonthFilter"
            size="small"
            clearable
            placeholder="全周期 (09月-12月)"
            style="width: 155px"
          >
            <el-option label="全周期 (09月-12月)" value="" />
            <el-option
              v-for="m in funnelMonthOptions"
              :key="m"
              :label="`${m} 月度数据`"
              :value="m"
            />
          </el-select>
        </div>
      </div>
    </div>

    <!-- 核心 KPI 概览卡片 -->
    <div v-if="show('funnel')" class="profile-kpis">
      <div class="profile-kpi-card hl">
        <div class="v">{{ (activeFunnelStats.total_visits || 0).toLocaleString() }}<small>次</small></div>
        <div class="k">走访总量</div>
      </div>
      <div class="profile-kpi-card">
        <div class="v">{{ (activeFunnelStats.customers || 0).toLocaleString() }}<small>家</small></div>
        <div class="k">覆盖客户数</div>
      </div>
      <div class="profile-kpi-card">
        <div class="v">{{ avgVisitsPerPerson }}<small>次/人</small></div>
        <div class="k">人均走访量</div>
      </div>
      <div class="profile-kpi-card">
        <div class="v">{{ Number(activeFunnelStats.photo_rate || 0).toFixed(1) }}<small>%</small></div>
        <div class="k">拍照打卡率</div>
      </div>
      <div class="profile-kpi-card">
        <div class="v">{{ Number(activeFunnelStats.coop_rate || 0).toFixed(1) }}<small>%</small></div>
        <div class="k">协同走访率</div>
      </div>
      <div class="profile-kpi-card hl">
        <div class="v">{{ (activeFunnelStats.lead_total || 0).toLocaleString() }}<small>条</small></div>
        <div class="k">商机线索产出</div>
      </div>
      <div class="profile-kpi-card hl">
        <div class="v">{{ (activeFunnelStats.contract_total || 0).toLocaleString() }}<small>笔</small></div>
        <div class="k">新签合同产出</div>
      </div>
      <div class="profile-kpi-card hl">
        <div class="v">{{ Math.round(activeFunnelStats.total_points || 0).toLocaleString() }}<small>分</small></div>
        <div class="k">政企积分总量</div>
      </div>
      <div class="profile-kpi-card">
        <div class="v" style="font-size: 14px; line-height: 30px;">{{ gradeDistText }}</div>
        <div class="k">综合评级分布</div>
      </div>
    </div>

    <!-- 画像视角切换 Tab + 通用按月筛选（仅在画像对标页显示） -->
    <div v-if="show('portrait')" class="flex flex-wrap items-center justify-between gap-3 mb-4">
      <div class="flex flex-wrap items-center gap-2 p-1.5 rounded-xl bg-white border border-slate-200 shadow-sm w-fit">
        <button
          type="button"
          class="px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border-0"
          :class="portraitTab === 'manager' ? 'bg-blue-600 text-white shadow-sm' : 'bg-transparent text-slate-600 hover:bg-slate-100'"
          @click="switchPortraitTab('manager')"
        >
          👤 客户经理画像 ({{ rawPeople.length }})
        </button>
        <button
          type="button"
          class="px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border-0"
          :class="portraitTab === 'cp' ? 'bg-blue-600 text-white shadow-sm' : 'bg-transparent text-slate-600 hover:bg-slate-100'"
          @click="switchPortraitTab('cp')"
        >
          🔧 客维CP画像 ({{ cpProfiles.length }})
        </button>
        <button
          type="button"
          class="px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border-0"
          :class="portraitTab === 'branch' ? 'bg-blue-600 text-white shadow-sm' : 'bg-transparent text-slate-600 hover:bg-slate-100'"
          @click="switchPortraitTab('branch')"
        >
          🏛️ 支局画像 ({{ branchProfiles.length }})
        </button>
      </div>
    </div>

    <!-- 章节 00：四维象限与转化漏斗 -->
    <div v-if="show('portrait') && portraitTab === 'manager'" class="profile-sec-head flex-wrap justify-between gap-2">
      <div class="flex items-center gap-2.5">
        <span class="profile-sec-no">00</span>
        <h2>四维象限（走访勤 × 产出高）与结果转化关联</h2>
      </div>
    </div>
    <div v-if="show('portrait') && portraitTab === 'manager'" class="profile-sec-sub">
      右上区为「双高标杆」，左下区为「双低预警」（产出 28% · 勤勉 25% · 深耕 20% · 广度 12% · 协同 10% · 计划 5%）；点击任意散点直接查看该客户经理详情画像与绩效沟通建议
    </div>

    <!-- 4.3 表彰：六边形面积最大（全能标杆 Top 6）（暂时隐藏） -->
    <div v-if="false && show('portrait') && hexagonTopPeople.length" class="profile-panel" style="margin-bottom: 18px; background: linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%); border-color: #bfdbfe;">
      <h3 class="flex-wrap gap-2" style="margin-bottom: 10px;">
        <div class="flex items-center gap-2">
          <span>🏆 六边形全能标杆表彰（六维雷达面积最大 Top 6）</span>
          <span class="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
            六维均衡度 × 结果产出综合表彰
          </span>
        </div>
        <span class="hint">面积计算：六维雷达图正六边形覆盖率（点击卡片查看雷达图）</span>
      </h3>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
        <div
          v-for="(hp, hIdx) in hexagonTopPeople"
          :key="hp.name"
          class="p-2.5 rounded-lg bg-white border border-blue-100 shadow-sm cursor-pointer hover:border-blue-400 transition-all"
          @click="openPersonByName(hp)"
        >
          <div class="flex items-center justify-between">
            <span class="font-bold text-sm text-slate-800">
              {{ hIdx === 0 ? "🥇" : hIdx === 1 ? "🥈" : hIdx === 2 ? "🥉" : `#${hIdx + 1}` }}
              {{ hp.name }}
            </span>
            <span class="text-xs font-bold text-blue-600">{{ hp.radar_area_pct }}%面积</span>
          </div>
          <div class="text-xs text-slate-500 mt-1">{{ hp.branch }} · 综合 {{ hp.total }}分</div>
          <div class="text-xs text-emerald-700 font-medium mt-1">
            面积值 {{ hp.radar_area }} · {{ hp.grade?.g || "A" }}级
          </div>
        </div>
      </div>
    </div>

    <div v-if="show('portrait') && portraitTab === 'manager'" class="profile-panel" style="margin-bottom: 20px;">
      <h3 class="flex-wrap gap-2">
        <span>🎯 客户经理四维象限图（点击圆点查看详情）</span>
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs text-slate-500">着色月份/增长率口径：</span>
          <el-select
            v-model="quadrantGridMonth"
            size="small"
            style="width: 195px"
            @change="renderCharts"
          >
            <el-option
              v-for="opt in quadrantColorOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>
          <span
            v-if="quadrantMetricSummary"
            class="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200"
          >
            {{ quadrantMetricSummary }}
          </span>
          <span class="hint">圆圈大小=周赛预估绩效奖励 · 颜色越深=增长率/收入越高</span>
        </div>
      </h3>
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div class="flex flex-wrap gap-2">
          <span class="px-2.5 py-1 rounded text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            ● 右上·双高标杆 ({{ quadrantCounts.white }}人)
          </span>
          <span class="px-2.5 py-1 rounded text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            ● 左下·双低预警 ({{ quadrantCounts.black }}人)
          </span>
          <span class="px-2.5 py-1 rounded text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            ● 右下·勤跑待转化 ({{ quadrantCounts.grey_busy }}人)
          </span>
          <span class="px-2.5 py-1 rounded text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            ● 左上·存量大单型 ({{ quadrantCounts.grey_potential }}人)
          </span>
        </div>
        <div class="flex items-center gap-2 text-xs text-slate-600">
          <span>{{ currentQuadrantColorLabel }}：四象限分色（浅=低 → 深=高） · ⚪圆圈越大=周赛预估奖励越高 ·</span>
          <span
            style="display: inline-block; width: 10px; height: 10px; border-radius: 999px; background: #cbd5e1; border: 1px solid #94a3b8;"
          ></span>
          <span>灰色=当月无数据</span>
        </div>
      </div>
      <div ref="quadrantChartRef" style="width: 100%; height: 540px;"></div>
    </div>

    <div v-if="show('funnel', 'touchpoint')" class="profile-grid-2" style="margin-bottom: 28px; grid-template-columns: 1fr;">
      <div v-if="show('funnel')" class="profile-panel">
        <h3>
          <span>🔗 走访 ➔ 线索 ➔ 新签合同 销售漏斗</span>
          <span class="hint">基于客户名称跨表关联</span>
        </h3>
        <div v-for="(step, idx) in funnelSteps" :key="idx" class="funnel-step">
          <div class="flex flex-wrap justify-between items-center gap-2 text-xs mb-1">
            <span class="font-semibold text-slate-700">{{ step.label }}</span>
            <div class="flex flex-wrap items-center gap-2">
              <template v-if="step.revBadges && step.revBadges.length">
                <span
                  v-for="(rb, rIdx) in step.revBadges"
                  :key="rIdx"
                  class="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                  :class="rb.cls"
                  :title="rb.tip || ''"
                >
                  {{ rb.text }}
                </span>
              </template>
              <span v-if="!step.hideCount" class="text-blue-600 font-bold">{{ step.value.toLocaleString() }} ({{ step.pct }}%)</span>
            </div>
          </div>
          <div class="funnel-step-bar">
            <i :style="{ width: (step.barWidth ?? step.pct) + '%', background: step.color }"></i>
          </div>
        </div>
      </div>

      <div v-if="show('touchpoint')" class="profile-panel">
        <h3>
          <span>📈 按月产能趋势（走访 · 线索 · 合同 · 积分）</span>
          <span class="hint">历史月份对比</span>
        </h3>
        <table class="profile-table">
          <thead>
            <tr>
              <th>月份</th>
              <th>走访量</th>
              <th>线索数</th>
              <th>新签合同</th>
              <th>签约额(万)</th>
              <th>政企积分</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(m, idx) in monthRows"
              :key="m.month"
              :style="idx === monthRows.length - 1 ? { background: '#eff6ff' } : {}"
            >
              <td>
                <b :style="idx === monthRows.length - 1 ? { color: '#2563eb' } : {}">{{ m.month }}</b>
              </td>
              <td>{{ m.visits.toLocaleString() }}</td>
              <td>{{ m.clues }}</td>
              <td>{{ m.contracts }} 笔</td>
              <td class="font-semibold text-emerald-600">{{ m.amount }}</td>
              <td class="font-semibold" style="color: #d97706;">{{ m.points }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 钱塘区真实地图热力图 (Leaflet + 高德地图瓦片 + 企业点位) -->
    <div v-if="show('funnel')" class="profile-panel" style="margin-bottom: 28px;">
      <h3 class="flex-wrap gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span>🗺️ 钱塘区政企「走访 · 商机 · 签约」真实地图热力分布</span>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
            统计周期：{{ group.start || "--" }} 至 {{ group.end || "--" }}（共 {{ group.days_span || 0 }} 天）
          </span>
        </div>
        <div class="flex gap-1.5 flex-wrap">
          <button
            v-for="m in heatmapModes"
            :key="m.key"
            type="button"
            class="hm-mode-btn"
            :class="{ active: heatmapMode === m.key }"
            @click="switchHeatmapMode(m.key)"
          >
            {{ m.label }}
          </button>
        </div>
      </h3>
      <!-- 热力图筛选工具栏（支持街道、客户经理、月份、日期范围、关键词） -->
      <div class="flex flex-wrap items-center gap-2 mt-2 mb-3">
        <el-select
          v-model="heatmapStreetFilter"
          placeholder="全部街道"
          clearable
          size="small"
          style="width: 130px"
          @change="handleHeatmapFilterChange"
        >
          <el-option
            v-for="st in sortedHeatmapStreets"
            :key="st.name"
            :label="st.name"
            :value="st.name"
          />
        </el-select>
        <el-select
          v-model="heatmapManagerFilter"
          placeholder="选客户经理(到人)"
          clearable
          filterable
          size="small"
          style="width: 145px"
          @change="renderHeatmap"
        >
          <el-option
            v-for="mgr in heatmapManagerOptions"
            :key="mgr"
            :label="mgr"
            :value="mgr"
          />
        </el-select>
        <el-select
          v-model="heatmapMonthFilter"
          placeholder="全部月份"
          clearable
          size="small"
          style="width: 120px"
          @change="renderHeatmap"
        >
          <el-option
            v-for="ym in heatmapMonthOptions"
            :key="ym"
            :label="ym"
            :value="ym"
          />
        </el-select>
        <el-date-picker
          v-model="heatmapDateRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          size="small"
          style="width: 215px"
          @change="renderHeatmap"
        />
        <el-input
          v-model.trim="heatmapKeyword"
          placeholder="搜企业名 / address 地址..."
          clearable
          size="small"
          style="width: 190px"
          @input="renderHeatmap"
        />
        <el-button
          v-if="heatmapStreetFilter || heatmapManagerFilter || heatmapMonthFilter || heatmapDateRange || heatmapKeyword"
          size="small"
          @click="resetHeatmapFilter"
        >
          重置筛选
        </el-button>
        <span class="text-xs text-slate-500 ml-auto">
          当前地图显示 <b class="text-blue-600">{{ heatmapVisibleCount.toLocaleString() }}</b> 个点位 · 累计走访 <b class="text-emerald-600">{{ heatmapVisibleVisits.toLocaleString() }}</b> 次
        </span>
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 mt-2">
        <div class="lg:col-span-7">
          <div
            ref="leafletMapRef"
            style="height: 430px; border-radius: 10px; border: 1px solid #e2e8f0; z-index: 1;"
          ></div>
        </div>
        <div class="lg:col-span-5 overflow-x-auto max-h-[430px] overflow-y-auto">
          <table class="profile-table">
            <thead>
              <tr>
                <th>街道 / 区块</th>
                <th>走访</th>
                <th>商机</th>
                <th>签约(万)</th>
                <th>工业库</th>
                <th>热度</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="st in sortedHeatmapStreets"
                :key="st.name"
                class="cursor-pointer hover:bg-blue-50"
                title="点击地图聚焦到该街道"
                @click="focusStreetOnMap(st.name)"
              >
                <td>
                  <b>{{ st.name }}</b>
                  <span class="text-xs text-slate-400 ml-1">({{ st.area }})</span>
                </td>
                <td>{{ (st.visits || 0).toLocaleString() }}</td>
                <td>{{ st.clues || 0 }}</td>
                <td class="font-semibold text-emerald-600">
                  {{ (Number(st.contract_amount || 0) / 10000).toFixed(1) }}
                </td>
                <td>{{ st.enterprises || 0 }}</td>
                <td class="font-bold text-amber-600">{{ st.heat_score || 0 }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- 章节 01：时空节律与各支局战斗力 -->
    <div v-if="show('funnel', 'portrait')" class="profile-sec-head">
      <span class="profile-sec-no">01</span>
      <h2>时空节律与支局战斗力对比</h2>
    </div>
    <div v-if="show('funnel', 'portrait')" class="profile-sec-sub">深入走访真实时间与业务场景分布，洞察客户经理工作节奏与各支局表现</div>

    <div v-if="show('funnel')" class="profile-grid-2" style="margin-bottom: 24px;">
      <div class="profile-panel">
        <h3>
          <span>⏰ 走访时刻分布（小时分布）</span>
          <span class="hint">上午 9~11 点与下午 14~16 点为双高峰</span>
        </h3>
        <div class="profile-bars">
          <div
            v-for="h in hourBars"
            :key="h.label"
            class="b"
            :class="{ peak: h.isPeak }"
          >
            <div class="col" :style="{ height: h.pct + '%' }">
              <span>{{ h.count }}</span>
            </div>
            <div class="n">{{ h.label }}</div>
          </div>
        </div>
      </div>

      <div class="profile-panel">
        <h3>
          <span>📅 走访星期节律（周一至周日）</span>
          <span class="hint">工作日分布均匀，周末轻量维系</span>
        </h3>
        <div class="profile-bars">
          <div
            v-for="w in weekBars"
            :key="w.label"
            class="b"
            :class="{ peak: w.isPeak }"
          >
            <div class="col" :style="{ height: w.pct + '%' }">
              <span>{{ w.count }}</span>
            </div>
            <div class="n">{{ w.label }}</div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="show('portrait') && portraitTab === 'manager'" class="profile-panel" style="overflow-x: auto; margin-bottom: 32px;">
      <h3 class="flex-wrap gap-2">
        <div class="flex items-center gap-2 flex-wrap">
          <span>🏢 各支局战斗力对比</span>
          <span class="profile-chip">
            统计周期：{{ branchBattleMonthFilter ? `${branchBattleMonthFilter} 月度` : `${group.start || '2026-09-01'} 至 ${group.end || '2026-12-07'}` }}
          </span>
        </div>
        <div class="flex items-center gap-2">
          <el-select
            v-model="branchBattleMonthFilter"
            size="small"
            clearable
            placeholder="全周期 (9-12月)"
            style="width: 155px;"
          >
            <el-option label="全周期 (9-12月)" value="" />
            <el-option
              v-for="m in branchBattleMonthOptions"
              :key="m"
              :label="`${m} 月度`"
              :value="m"
            />
          </el-select>
          <span class="hint">按总走访量与人均走访排序</span>
        </div>
      </h3>
      <table class="profile-table">
        <thead>
          <tr>
            <th>支局名称</th>
            <th>人数</th>
            <th>总走访量</th>
            <th>人均走访</th>
            <th>线索</th>
            <th>新签合同</th>
            <th>积分(w)</th>
            <th>周完成率</th>
            <th style="width: 140px;">走访占比</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="b in branchList" :key="b.name">
            <td><b>{{ b.name }}</b></td>
            <td>{{ b.people }}</td>
            <td>{{ b.visits }}</td>
            <td>{{ Math.round(b.avg_visits || 0) }}</td>
            <td>{{ b.leads }}</td>
            <td>{{ b.contracts }}</td>
            <td>{{ (Number(b.points || 0) / 10000).toFixed(1) }}w</td>
            <td>{{ b.comp_rate !== null && b.comp_rate !== undefined ? b.comp_rate + '%' : '-' }}</td>
            <td>
              <div class="flex items-center gap-2">
                <div class="minibar flex-1">
                  <i :style="{ width: b.sharePct + '%' }"></i>
                </div>
                <span class="text-xs text-slate-500">{{ b.sharePct }}%</span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 章节 02：触点周产能与产品结构 + 产能预警 -->
    <div v-if="show('touchpoint')" class="profile-sec-head flex-wrap justify-between gap-2">
      <div class="flex items-center gap-2.5">
        <span class="profile-sec-no">02</span>
        <h2>触点周产能 {{ (wc.weekly || []).length || 0 }} 周走势与产品结构</h2>
      </div>
      <!-- 2.1 智企工程师与客户经理分开看 -->
      <div class="flex items-center gap-1.5">
        <button
          v-for="rt in wcRoleTabs"
          :key="rt.key"
          type="button"
          class="hm-mode-btn"
          :class="{ active: wcRoleFilter === rt.key }"
          @click="wcRoleFilter = rt.key"
        >
          {{ rt.label }}
        </button>
      </div>
    </div>
    <div v-if="show('touchpoint')" class="profile-sec-sub">
      {{ wcSubTitle }}
    </div>

    <div v-if="show('touchpoint')" class="profile-grid-2" style="margin-bottom: 24px;">
      <div class="profile-panel">
        <h3 class="flex-wrap gap-2">
          <span style="font-size: 16px;">📈 触点周产能 {{ (wc.weekly || []).length || 0 }} 周连续走势</span>
          <span class="hint" style="font-size: 12.5px; color: #2563eb; font-weight: 600;">
            💡 点击任意周柱子可查看当周产品结构与出单明细
          </span>
        </h3>
        <div class="profile-bars" style="height: 235px; padding-top: 30px; gap: 8px; overflow-x: auto;">
          <div
            v-for="w in wc.weekly || []"
            :key="w.lab"
            class="b"
            style="cursor: pointer; padding: 4px 3px; border-radius: 8px; transition: all 0.2s;"
            :style="
              activeTouchpointWeekObj?.lab === w.lab
                ? 'background: rgba(37, 99, 235, 0.08); box-shadow: inset 0 0 0 1.5px #2563eb;'
                : ''
            "
            @click="selectedTouchpointWeek = w.lab"
          >
            <div
              class="col"
              :style="{
                height: Math.max(6, weeklyBarPct(w.tot)) + '%',
                width: '32px',
                background:
                  activeTouchpointWeekObj?.lab === w.lab
                    ? 'linear-gradient(180deg, #f59e0b 0%, #d97706 100%)'
                    : 'linear-gradient(180deg, #60a5fa 0%, #2563eb 100%)',
                boxShadow:
                  activeTouchpointWeekObj?.lab === w.lab
                    ? '0 4px 12px rgba(217, 119, 6, 0.35)'
                    : 'none',
              }"
            >
              <span
                style="font-size: 12.5px; font-weight: 700; top: -21px;"
                :style="{ color: activeTouchpointWeekObj?.lab === w.lab ? '#b45309' : '#1e40af' }"
              >
                {{ Number(w.tot || 0).toFixed(2) }}
              </span>
            </div>
            <div
              class="n"
              style="font-size: 11.5px; font-weight: 600; margin-top: 8px; white-space: nowrap;"
              :style="{ color: activeTouchpointWeekObj?.lab === w.lab ? '#1d4ed8' : '#334155' }"
            >
              {{ w.lab }}
            </div>
            <div style="font-size: 11.5px; color: #64748b; margin-top: 2px;">{{ w.pos }}人</div>
          </div>
        </div>
        <div class="mt-5">
          <div class="flex items-center justify-between flex-wrap gap-2 mb-3">
            <div class="text-sm font-semibold text-slate-800">
              📊 【{{ activeTouchpointWeekObj?.lab || "-" }}】当周产品结构（合计
              <b class="text-blue-700">{{ Number(activeTouchpointWeekObj?.tot ?? wc.ov?.latest ?? 0).toFixed(2) }}</b>
              万 · 出单 <b>{{ activeTouchpointWeekObj?.pos ?? 0 }}</b> 人）
            </div>
            <span class="px-2 py-0.5 rounded-full text-xs bg-amber-50 text-amber-800 border border-amber-200">
              当前选中周：{{ activeTouchpointWeekObj?.lab || "-" }}
            </span>
          </div>
          <div v-if="hasActiveTouchpointProds" class="space-y-2.5">
            <div v-for="p in activeTouchpointProds" :key="p.name" class="flex items-center gap-3 text-sm">
              <span style="width: 112px; color: #475569; font-weight: 500;">{{ p.name }}</span>
              <div
                class="minibar flex-1"
                style="height: 10px; background: #e2e8f0; border-radius: 999px; overflow: hidden;"
              >
                <i
                  :style="{
                    display: 'block',
                    height: '100%',
                    width: (p.p || 0) + '%',
                    background: 'linear-gradient(90deg, #3b82f6, #1d4ed8)',
                    borderRadius: '999px',
                  }"
                ></i>
              </div>
              <span style="width: 132px; text-align: right; color: #1e293b; font-weight: 600;">
                {{ p.v }} 万（{{ p.p }}%）
              </span>
            </div>
          </div>
          <div
            v-else
            class="rounded-lg border border-dashed border-slate-200 bg-slate-50/80 px-4 py-5 text-center text-xs text-slate-500"
          >
            <div>
              该周原始触点台账仅汇总了周总产能（<b class="text-slate-700">{{ Number(activeTouchpointWeekObj?.tot ?? 0).toFixed(2) }}</b> 万），未拆分六大产品明细。
            </div>
            <div v-if="touchpointWeeksWithProds.length" class="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
              <span>可点击查看有产品明细的周次：</span>
              <button
                v-for="pw in touchpointWeeksWithProds"
                :key="'pw-' + pw.lab"
                type="button"
                class="px-2 py-0.5 rounded border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 cursor-pointer"
                @click="selectedTouchpointWeek = pw.lab"
              >
                {{ pw.lab }}
              </button>
            </div>
          </div>

        </div>
      </div>

      <!-- 右侧：当周出单人员明细（客户经理 + 智企工程师分块展示，随点击周柱子联动） -->
      <div class="profile-panel flex flex-col gap-4">
        <div>
          <h3 class="flex-wrap gap-2">
            <span>🏅 【{{ activeTouchpointWeekObj?.lab || "-" }}】当周客户经理出单明细（{{ activeWeekManagerList.length }} 人）</span>
            <span class="hint">按当周产能排序 · 点击姓名查看画像</span>
          </h3>
          <div
            v-if="activeWeekManagerList.length"
            class="flex flex-wrap gap-1.5"
            style="max-height: 220px; overflow-y: auto;"
          >
            <button
              v-for="mp in activeWeekManagerList"
              :key="'mgr-' + mp.name"
              type="button"
              class="px-2 py-1 rounded text-xs cursor-pointer border border-blue-100 bg-blue-50/60 hover:bg-blue-100 text-slate-800 transition-colors"
              :title="`${mp.name}（${mp.branch} · ${mp.role}）当周产能 ${mp.val} 万${mp.top_prod ? ' · 主力产品：' + mp.top_prod : ''}`"
              @click="openPersonByName(mp)"
            >
              <b>{{ mp.name }}</b>
              <span class="text-slate-500">({{ mp.branch }})</span>
              <span class="text-blue-700 font-bold ml-1">{{ mp.val }}万</span>
            </button>
          </div>
          <div v-else class="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-lg">
            {{ wcRoleFilter === "engineer" ? "当前已筛选「仅看智企工程师」，请在下方查看智企出单明细" : "该周暂无客户经理出单记录" }}
          </div>
        </div>

        <div class="pt-3 border-t border-slate-200">
          <h3 class="flex-wrap gap-2">
            <span>🔧 【{{ activeTouchpointWeekObj?.lab || "-" }}】当周智企工程师出单明细（{{ activeWeekEngineerList.length }} 人）</span>
            <span class="hint">智企工程师独立核算 · 点击姓名查看画像</span>
          </h3>
          <div
            v-if="activeWeekEngineerList.length"
            class="flex flex-wrap gap-1.5"
            style="max-height: 220px; overflow-y: auto;"
          >
            <button
              v-for="mp in activeWeekEngineerList"
              :key="'eng-' + mp.name"
              type="button"
              class="px-2 py-1 rounded text-xs cursor-pointer border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-slate-800 transition-colors"
              :title="`${mp.name}（${mp.branch} · ${mp.role}）当周产能 ${mp.val} 万${mp.top_prod ? ' · 主力产品：' + mp.top_prod : ''}`"
              @click="openPersonByName(mp)"
            >
              <b>{{ mp.name }}</b>
              <span class="text-slate-500">({{ mp.branch }})</span>
              <span class="text-emerald-700 font-bold ml-1">{{ mp.val }}万</span>
            </button>
          </div>
          <div v-else class="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-lg">
            {{ wcRoleFilter === "manager" ? "当前已筛选「仅看客户经理」，切换「全部 / 智企工程师」可查看智企明细" : "该周暂无智企工程师出单记录" }}
          </div>
        </div>
      </div>
    </div>

    <!-- 下方整行：触点产能预警与新人破零监测 -->
    <div v-if="show('touchpoint')" class="profile-panel" style="margin-bottom: 24px;">
      <h3 class="flex-wrap gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span>⚠️ 触点产能预警与新人破零监测</span>
          <span
            v-if="wc.warn_compare_period"
            class="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200"
          >
            月度对比：{{ wc.warn_compare_period }}
          </span>
        </div>
        <span class="hint">点击人员姓名可穿透查看三维视图</span>
      </h3>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div
          v-for="g in warnGroupMeta"
          :key="g.key"
          style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px;"
        >
          <div class="flex items-center justify-between">
            <span class="font-semibold text-sm" :style="{ color: g.color }">
              {{ g.key }} {{ g.label }}（{{ (wc.warn_groups?.[g.key] || []).length }}）
            </span>
            <span class="text-xs text-slate-400">{{ g.desc }}</span>
          </div>
          <div class="flex flex-wrap gap-1.5 mt-2">
            <button
              v-for="w in wc.warn_groups?.[g.key] || []"
              :key="w.name"
              type="button"
              class="px-2 py-0.5 rounded text-xs cursor-pointer border-0 hover:bg-blue-50 hover:text-blue-700 transition-colors"
              style="background: #f1f5f9;"
              :title="`${w.prev_month_label || '上月'} ${w.prev_month ?? 0}万 → ${w.curr_month_label || '本月'} ${w.curr_month ?? 0}万（月环比 ${w.month_mom ?? 0}%）`"
              @click.stop="openPersonByName(w)"
            >
              {{ w.name }}
              <i class="not-italic" style="color: #94a3b8;">({{ w.branch }})</i>
            </button>
            <span v-if="!(wc.warn_groups?.[g.key] || []).length" class="text-xs text-slate-400">
              暂无
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- 5.2 网运指标联动：对智企工程师、对 CP 的评价，智企标准动作与产出情况 -->
    <div v-if="show('touchpoint')" class="profile-sec-head flex-wrap justify-between gap-2">
      <div class="flex items-center gap-2.5 flex-wrap">
        <span class="profile-sec-no">02B</span>
        <h2>网运指标联动 · 智企工程师标准动作与 CP 协同评价</h2>
        <span class="profile-chip">数据周期：{{ cpEvalMonthFilter ? `${cpEvalMonthFilter} 月度` : '7-11月汇总' }}</span>
        <el-select
          v-model="cpEvalMonthFilter"
          size="small"
          clearable
          placeholder="分月筛选 (7-11月)"
          style="width: 150px;"
        >
          <el-option label="全部 (7-11月汇总)" value="" />
          <el-option label="2026-07 (7月)" value="2026-07" />
          <el-option label="2026-08 (8月)" value="2026-08" />
          <el-option label="2026-09 (9月)" value="2026-09" />
          <el-option label="2026-10 (10月)" value="2026-10" />
          <el-option label="2026-11 (11月)" value="2026-11" />
        </el-select>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <el-button size="small" plain type="primary" @click="cpRuleDialogVisible = true">
          📊 评分规则说明
        </el-button>
        <el-select
          v-model="cpEvalBranchFilter"
          size="small"
          clearable
          placeholder="全部支局/片区"
          style="width: 145px;"
        >
          <el-option v-for="b in cpEvalBranches" :key="b" :label="b" :value="b" />
        </el-select>
      </div>
    </div>
    <div v-if="show('touchpoint')" class="profile-sec-sub">
      联动网运开通、装维准时率、售前陪访标准动作与触点产出，支持客户经理及支局长对智企工程师、生态 CP 进行双向评价
    </div>
    <div v-if="show('touchpoint')" class="profile-panel" style="margin-bottom: 24px; overflow-x: auto;">
      <table class="profile-table">
        <thead>
          <tr>
            <th>姓名 / CP名称</th>
            <th>所属支局/片区</th>
            <th>产出(万)</th>
            <th style="text-align: center; white-space: nowrap;">工单（装机 / 故障 / 合计）</th>
            <th
              style="text-align: right; white-space: nowrap; cursor: pointer; user-select: none;"
              title="点击按 CP 积分排序"
              @click="toggleCpPointsSort"
            >
              CP积分
              <span class="ml-0.5 text-xs" :class="cpEvalPointsSort ? 'text-blue-600' : 'text-slate-400'">
                {{ cpEvalPointsSort === "desc" ? "↓" : cpEvalPointsSort === "asc" ? "↑" : "↕" }}
              </span>
            </th>
            <th style="text-align: right; white-space: nowrap;">画像分</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="cp in filteredCpEvaluations" :key="cp.target_name">
            <td>
              <b>{{ cp.target_name }}</b>
              <span v-if="cp.paired_managers?.length" class="text-xs text-slate-500 ml-1">
                / {{ cp.paired_managers.join("、") }}
              </span>
            </td>
            <td>{{ cp.branch }}</td>
            <td class="font-bold text-blue-600">{{ cp.total_6w }}</td>
            <td style="text-align: center; white-space: nowrap;">
              <button
                type="button"
                class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 cursor-pointer transition-colors"
                title="点击查看装机/故障工单明细"
                @click="openWorkOrderModal(cp)"
              >
                <span>装 {{ cp.work_order_install ?? 0 }}</span>
                <span class="text-slate-300">/</span>
                <span class="text-amber-700">故 {{ cp.work_order_fault ?? 0 }}</span>
                <span class="text-slate-300">/</span>
                <span class="text-slate-800">计 {{ cp.work_order_total ?? 0 }}</span>
              </button>
            </td>
            <td
              class="font-bold text-indigo-700"
              style="text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums;"
              :title="
                cp.paired_managers?.length
                  ? `本人 ${cp.self_points ?? 0} 分 + 客户经理(${cp.paired_managers.join('、')}) ${cp.mgr_points ?? 0} 分`
                  : `积分记录 ${cp.cp_points_cnt || 0} 条 · ${cp.prod_summary || ''}`
              "
            >
              {{ Number(cp.merged_points || 0).toLocaleString() }} 分
            </td>
            <td
              class="font-bold text-emerald-600"
              style="text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums;"
            >
              {{ cp.portrait_score !== null ? `${cp.portrait_score}分` : "-" }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 3.1 & 3.2 三级收入顶部层级导航（支局级 / 包区级 / 客户级） -->
    <div v-if="show('revenue')" class="profile-panel" style="margin-bottom: 18px; padding: 12px 18px;">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-sm font-bold text-slate-700">💰 三级收入穿透视图：</span>
          <button
            v-for="lv in revenueLevels"
            :key="lv.key"
            type="button"
            class="hm-mode-btn"
            :class="{ active: revenueLevelTab === lv.key }"
            @click="revenueLevelTab = lv.key"
          >
            {{ lv.label }}
          </button>
        </div>
        <span class="text-xs text-slate-500">按「支局（按月码号+周完成率） ➔ 包区网格（码号明细） ➔ 客户级（收入变化）」顺序穿透展示</span>
      </div>
    </div>

    <!-- ==================== 一级：支局级收入 ==================== -->
    <div v-if="show('revenue') && (revenueLevelTab === 'all' || revenueLevelTab === 'branch')" class="profile-sec-head">
      <span class="profile-sec-no">01</span>
      <h2>一级 · 支局级收入（按月码号收入 &amp; 周收入完成率）</h2>
    </div>
    <div v-if="show('revenue') && (revenueLevelTab === 'all' || revenueLevelTab === 'branch')" class="profile-sec-sub">
      先看各支局按月码号收入走势（{{ gridFirstMonthLabel }} → {{ gridLatestMonthLabel }}），再看钱塘区 {{ (dr.weekly_totals || []).length || 0 }} 周台阶与一次性收入完成率 · 最新完整周 {{ dr.latest_week || "-" }}
    </div>

    <!-- 1.1 支局按月码号收入汇总 -->
    <div v-if="show('revenue') && (revenueLevelTab === 'all' || revenueLevelTab === 'branch')" class="profile-panel" style="margin-bottom: 20px; overflow-x: auto;">
      <h3 class="flex-wrap gap-2">
        <span>🏛️ 各支局按月码号收入趋势（{{ gridFirstMonthLabel }} → {{ gridLatestMonthLabel }}）</span>
        <span class="grid-month-filter">
          对比月份：
          <select v-model="gridStartMonth" @change="reloadGridAnalysis">
            <option v-for="m in gridAvailableMonths" :key="'s-' + m" :value="m">{{ gridMonthLabel(m) }}</option>
          </select>
          →
          <select v-model="gridEndMonth" @change="reloadGridAnalysis">
            <option v-for="m in gridAvailableMonths" :key="'e-' + m" :value="m">{{ gridMonthLabel(m) }}</option>
          </select>
        </span>
        <span class="hint">口径：码号收入（按包区去重汇总，单位：万元）· 点击支局可穿透至包区明细</span>
      </h3>
      <table class="profile-table">
        <thead>
          <tr>
            <th>支局名称</th>
            <th style="text-align: center;">有效包区数</th>
            <th style="text-align: center;">覆盖客户经理</th>
            <th
              v-for="m in gridMonths"
              :key="'br-' + m"
              style="text-align: right;"
            >
              {{ gridMonthLabel(m) }}码号收入(万)
            </th>
            <th style="text-align: right;">{{ gridFirstMonthLabel }}→{{ gridLatestMonthLabel }}变化</th>
            <th style="text-align: center;">穿透</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="b in gridData?.branch_summary || []" :key="b.branch">
            <td><b>{{ b.branch }}</b></td>
            <td style="text-align: center;">{{ b.grid_count }}</td>
            <td style="text-align: center;">{{ b.manager_count }} 人</td>
            <td
              v-for="m in gridMonths"
              :key="'br-v-' + b.branch + m"
              style="text-align: right; font-variant-numeric: tabular-nums;"
              :class="{ 'font-bold text-sky-600': m === gridMonths[gridMonths.length - 1] }"
              :title="`${fmtAmount(b.revenues?.[m])} 元`"
            >
              {{ fmtWan(b.revenues?.[m]) }} 万
            </td>
            <td style="text-align: right; white-space: nowrap;">
              <span class="font-semibold" :style="{ color: diffColor(b.diff_rev) }" :title="`${diffSign(b.diff_rev)}${fmtAmount(b.diff_rev)} 元`">
                {{ diffSign(b.diff_rev) }}{{ fmtWan(b.diff_rev) }} 万
                <small>（{{ diffSign(b.diff_rate) }}{{ b.diff_rate }}%）</small>
              </span>
            </td>
            <td style="text-align: center; white-space: nowrap;">
              <button
                type="button"
                class="text-xs text-blue-600 hover:underline font-medium bg-transparent border-0 cursor-pointer"
                @click="drillToGridBranch(b.branch)"
              >
                看包区 →
              </button>
              <button
                type="button"
                class="text-xs text-emerald-600 hover:underline font-medium bg-transparent border-0 cursor-pointer ml-2"
                @click="openTrendModal('branch', b.branch)"
              >
                📈 1-10月
              </button>
            </td>
          </tr>
          <tr v-if="(gridData?.branch_summary || []).length" style="background: #f8fafc; font-weight: 700;">
            <td>全区合计</td>
            <td style="text-align: center;">{{ gridData?.kpis?.grid_count ?? 0 }}</td>
            <td style="text-align: center;">{{ gridData?.kpis?.manager_count ?? 0 }} 人</td>
            <td
              v-for="m in gridMonths"
              :key="'br-tot-' + m"
              style="text-align: right; font-variant-numeric: tabular-nums;"
              :class="{ 'text-sky-700': m === gridMonths[gridMonths.length - 1] }"
              :title="`${fmtAmount(gridData?.kpis?.total_revenues?.[m])} 元`"
            >
              {{ fmtWan(gridData?.kpis?.total_revenues?.[m]) }} 万
            </td>
            <td style="text-align: right; white-space: nowrap;">
              <span :style="{ color: diffColor(gridData?.kpis?.diff_total) }">
                {{ diffSign(gridData?.kpis?.diff_total) }}{{ fmtWan(gridData?.kpis?.diff_total) }} 万
                <small>（{{ diffSign(gridData?.kpis?.diff_rate) }}{{ gridData?.kpis?.diff_rate ?? 0 }}%）</small>
              </span>
            </td>
            <td style="text-align: center;">
              <button
                type="button"
                class="text-xs text-emerald-600 hover:underline font-medium bg-transparent border-0 cursor-pointer"
                @click="openTrendModal('branch', 'ALL', '钱塘全区合计')"
              >
                📈 1-10月
              </button>
            </td>
          </tr>
          <tr v-if="!(gridData?.branch_summary || []).length">
            <td :colspan="5 + gridMonths.length" class="empty-cell">暂无支局按月码号收入数据</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 1.2 钱塘区周收入趋势与支局完成率 -->
    <div v-if="show('revenue') && (revenueLevelTab === 'all' || revenueLevelTab === 'branch')" class="profile-grid-2" style="margin-bottom: 28px;">
      <div class="profile-panel" style="overflow-x: auto;">
        <h3>
          <span>📊 钱塘区 {{ (dr.weekly_totals || []).length || 0 }} 周产能收入趋势</span>
          <span class="hint">单位：万元 / 奖励：元</span>
        </h3>
        <table class="profile-table">
          <thead>
            <tr>
              <th>周次</th>
              <th>台阶(万)</th>
              <th>一次性(万)</th>
              <th>综合完成率</th>
              <th>奖励(元)</th>
              <th>专线/视联/云</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="w in dr.weekly_totals || []"
              :key="w.week"
              class="week-row"
              :class="{ 'week-row-active': selectedBranchWeek === w.week }"
              @click="selectedBranchWeek = w.week"
            >
              <td><b>{{ w.week }}</b></td>
              <td>{{ w.step }}</td>
              <td>{{ w.onetime }}</td>
              <td
                class="font-bold"
                :style="{ color: w.rate >= 80 ? '#16a34a' : w.rate >= 60 ? '#d97706' : '#dc2626' }"
              >
                {{ w.rate }}%
              </td>
              <td>{{ w.reward }}</td>
              <td class="text-xs text-slate-500">{{ w.line }} / {{ w.sl }} / {{ w.cloud }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="profile-panel" style="overflow-x: auto;">
        <h3>
          <span>🏅 各支局产能收入完成率</span>
          <span class="hint">{{ selectedBranchWeek || dr.branch_week || dr.latest_week || "-" }}</span>
        </h3>
        <table class="profile-table">
          <thead>
            <tr>
              <th>支局</th>
              <th>支局长</th>
              <th>台阶</th>
              <th>一次性</th>
              <th>完成率</th>
              <th>奖励(元)</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="b in currentBranchRows" :key="b.branch">
              <td><b>{{ b.branch }}</b></td>
              <td>{{ b.leader }}</td>
              <td>{{ b.step }}</td>
              <td>{{ b.onetime }}</td>
              <td
                class="font-bold"
                :style="{ color: b.rate >= 80 ? '#16a34a' : b.rate >= 60 ? '#d97706' : '#dc2626' }"
              >
                {{ b.rate }}%
              </td>
              <td :style="{ color: Number(b.reward) >= 0 ? '#16a34a' : '#dc2626' }">
                {{ b.reward }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ==================== 二级：包区网格 · 码号收入 ==================== -->
    <div v-if="show('revenue') && (revenueLevelTab === 'all' || revenueLevelTab === 'grid')" class="profile-sec-head flex-wrap justify-between gap-2">
      <div class="flex items-center gap-2.5">
        <span class="profile-sec-no">02</span>
        <h2>二级 · 包区网格 · 码号收入 · 人员对应独立分析</h2>
      </div>
    </div>
    <div v-if="show('revenue') && (revenueLevelTab === 'all' || revenueLevelTab === 'grid')" class="profile-sec-sub">
      独立展示各支局网格包区、月度码号收入趋势及客户经理包区对应关系（多人共包同一网格时，收入仅按包区统计一次、不重复累加）
    </div>

    <div v-if="show('revenue') && (revenueLevelTab === 'all' || revenueLevelTab === 'grid')" class="grid grid-cols-2 lg:grid-cols-4 gap-3" style="margin-bottom: 16px;">
      <div class="profile-panel" style="text-align: center;">
        <div class="text-2xl font-bold text-sky-600">{{ gridData?.kpis?.grid_count ?? 0 }}</div>
        <div class="text-xs text-slate-500 mt-1">有效包区网格</div>
      </div>
      <div class="profile-panel" style="text-align: center;">
        <div class="text-2xl font-bold text-indigo-600">{{ gridData?.kpis?.manager_count ?? 0 }}</div>
        <div class="text-xs text-slate-500 mt-1">包区覆盖客户经理</div>
      </div>
      <div class="profile-panel" style="text-align: center;">
        <div class="text-2xl font-bold text-emerald-600">
          {{ ((gridData?.kpis?.latest_total ?? 0) / 10000).toFixed(2) }} 万
        </div>
        <div class="text-xs text-slate-500 mt-1">
          {{ gridLatestMonthLabel }}码号总收入
        </div>
      </div>
      <div class="profile-panel" style="text-align: center;">
        <div
          class="text-2xl font-bold"
          :style="{ color: (gridData?.kpis?.diff_total ?? 0) >= 0 ? '#16a34a' : '#dc2626' }"
        >
          {{ (gridData?.kpis?.diff_total ?? 0) >= 0 ? "+" : "" }}{{ ((gridData?.kpis?.diff_total ?? 0) / 10000).toFixed(2) }} 万
          <span class="text-sm">（{{ (gridData?.kpis?.diff_rate ?? 0) >= 0 ? "+" : "" }}{{ gridData?.kpis?.diff_rate ?? 0 }}%）</span>
        </div>
        <div class="text-xs text-slate-500 mt-1">
          {{ gridFirstMonthLabel }} → {{ gridLatestMonthLabel }}趋势
        </div>
      </div>
    </div>

    <div v-if="show('revenue') && (revenueLevelTab === 'all' || revenueLevelTab === 'grid')" class="profile-panel" style="margin-bottom: 28px;">
      <h3 class="flex-wrap gap-2">
        <span>📦 包区网格收入明细</span>
        <span class="hint">单位：万元 · 连续两个月 {{ gridFirstMonthLabel }}→{{ gridLatestMonthLabel }}</span>
        <span class="grid-month-filter">
          对比月份：
          <select v-model="gridStartMonth" @change="reloadGridAnalysis">
            <option v-for="m in gridAvailableMonths" :key="'gds-' + m" :value="m">{{ gridMonthLabel(m) }}</option>
          </select>
          →
          <select v-model="gridEndMonth" @change="reloadGridAnalysis">
            <option v-for="m in gridAvailableMonths" :key="'gde-' + m" :value="m">{{ gridMonthLabel(m) }}</option>
          </select>
        </span>
      </h3>

      <div class="grid-toolbar">
        <div class="grid-tabs">
          <button
            v-for="t in gridTabs"
            :key="t.key"
            type="button"
            class="hm-mode-btn"
            :class="{ active: gridView === t.key }"
            @click="gridView = t.key"
          >
            {{ t.label }}
          </button>
          <span class="grid-tabs-divider"></span>
          <button
            v-for="t in gridTrendOptions"
            :key="t.key"
            type="button"
            class="hm-mode-btn"
            :class="{ active: gridTrend === t.key }"
            @click="setGridTrend(t.key)"
          >
            {{ t.label }}
          </button>
        </div>
        <div class="grid-filters">
          <span class="grid-count">{{ gridCountText }}</span>
          <select v-model="gridBranch" class="grid-select">
            <option value="">全部支局({{ (gridData?.branches || []).length }})</option>
            <option v-for="b in gridData?.branches || []" :key="b" :value="b">{{ b }}</option>
          </select>
          <input
            v-model.trim="gridKeyword"
            class="grid-search"
            type="text"
            placeholder="🔍 按支局 / 包区名 / 包区ID / 经理 / 工号搜索"
          />
        </div>
      </div>

      <div class="grid-table-wrap">
        <table class="profile-table">
          <thead v-if="gridView === 'grids'">
            <tr>
              <th>支局</th>
              <th>网格 / 企业</th>
              <th>网格ID</th>
              <th>客户经理（工号）</th>
              <th>智企工程师</th>
              <th
                v-for="m in gridMonths"
                :key="m"
                class="th-sort"
                style="text-align: right;"
                @click="setGridSort(m)"
              >
                {{ gridMonthLabel(m) }} <i>{{ gridSortIcon(m) }}</i>
              </th>
              <th class="th-sort" style="text-align: right;" @click="setGridSort('diff')">
                {{ gridFirstMonthLabel }}→{{ gridLatestMonthLabel }}变化 <i>{{ gridSortIcon("diff") }}</i>
              </th>
              <th style="text-align: center;">下钻</th>
            </tr>
          </thead>
          <thead v-else-if="gridView === 'managers'">
            <tr>
              <th>客户经理</th>
              <th>工号</th>
              <th>所属支局</th>
              <th style="text-align: center;">包区数</th>
              <th>所负责包区清单</th>
              <th
                v-for="m in gridMonths"
                :key="m"
                class="th-sort"
                style="text-align: right;"
                @click="setGridSort(m)"
              >
                所管包区{{ gridMonthLabel(m) }} <i>{{ gridSortIcon(m) }}</i>
              </th>
            </tr>
          </thead>
          <thead v-else>
            <tr>
              <th>来源</th>
              <th>支局</th>
              <th>网格 / 包区名称</th>
              <th>包区ID</th>
              <th>关联人员</th>
              <th>状态</th>
              <th>备注说明</th>
            </tr>
          </thead>

          <tbody v-if="gridView === 'grids'">
            <tr v-for="r in gridDetailRows" :key="r.id">
              <td class="text-xs text-slate-500">{{ r.branch }}</td>
              <td><b>{{ r.grid_name }}</b></td>
              <td class="font-mono text-xs text-slate-500">{{ r.area_id || "-" }}</td>
              <td>
                <template v-if="(r.managers || []).length">
                  <span v-for="m in r.managers" :key="m.manager + m.manager_code" class="profile-chip">
                    <b>{{ m.manager }}</b>
                    <small style="color: #64748b;">({{ m.manager_code || "-" }})</small>
                  </span>
                </template>
                <span v-else class="text-xs text-slate-400">未关联人员</span>
              </td>
              <td>
                <span v-if="r.engineer" class="profile-chip"><b>{{ r.engineer }}</b></span>
                <span v-else class="text-xs text-slate-400">-</span>
              </td>
              <td
                v-for="m in gridMonths"
                :key="m"
                style="text-align: right; font-variant-numeric: tabular-nums;"
                :class="{ 'font-semibold text-sky-600': m === gridMonths[gridMonths.length - 1] }"
              >
                {{ fmtWan1(r.revenues?.[m]) }}
              </td>
              <td style="text-align: right; white-space: nowrap;">
                <span class="font-semibold" :style="{ color: diffColor(r.diff_rev) }">
                  {{ diffSign(r.diff_rev) }}{{ fmtWan1(r.diff_rev) }}
                  <small>（{{ diffSign(r.diff_rate) }}{{ r.diff_rate }}%）</small>
                </span>
              </td>
              <td style="text-align: center; white-space: nowrap;">
                <button
                  type="button"
                  class="text-xs text-blue-600 hover:underline font-medium bg-transparent border-0 cursor-pointer"
                  @click="drillGridToCustomers(r.grid_name)"
                >
                  看客户 →
                </button>
                <button
                  type="button"
                  class="text-xs text-emerald-600 hover:underline font-medium bg-transparent border-0 cursor-pointer ml-2"
                  @click="openTrendModal('grid', r.grid_name)"
                >
                  📈 1-10月
                </button>
              </td>
            </tr>
            <tr v-if="!gridDetailRows.length">
              <td colspan="10" class="empty-cell">暂无符合条件的包区网格记录</td>
            </tr>
          </tbody>

          <tbody v-else-if="gridView === 'managers'">
            <tr v-for="m in gridManagerRows" :key="m.manager + m.manager_code">
              <td><b>{{ m.manager }}</b></td>
              <td class="font-mono text-xs text-slate-500">{{ m.manager_code || "-" }}</td>
              <td class="text-xs text-slate-500">{{ m.branch }}</td>
              <td style="text-align: center;"><b>{{ m.grid_count }}</b></td>
              <td>
                <span
                  v-for="g in m.grids"
                  :key="g.grid_name + g.area_id"
                  class="profile-chip"
                  :class="{ shared: g.share_count > 1 }"
                >
                  {{ g.grid_name }}
                  <small v-if="g.share_count > 1" style="color: #d97706;">(共{{ g.share_count }}人)</small>
                </span>
              </td>
              <td
                v-for="mm in gridMonths"
                :key="mm"
                style="text-align: right; font-variant-numeric: tabular-nums;"
                :class="{ 'font-semibold text-sky-600': mm === gridMonths[gridMonths.length - 1] }"
              >
                {{ fmtWan1(m.revenues?.[mm]) }}
              </td>
            </tr>
            <tr v-if="!gridManagerRows.length">
              <td colspan="8" class="empty-cell">暂无符合条件的客户经理包区记录</td>
            </tr>
          </tbody>

          <tbody v-else>
            <tr v-for="r in gridUnmatchedRows" :key="r.id">
              <td><span class="profile-chip">{{ r.source_type }}</span></td>
              <td class="text-xs text-slate-500">{{ r.branch }}</td>
              <td><b>{{ r.grid_name }}</b></td>
              <td class="font-mono text-xs text-slate-500">{{ r.area_id || "-" }}</td>
              <td class="text-xs">
                {{ (r.managers || []).map((m: any) => `${m.manager}(${m.manager_code || "-"})`).join("、") || "-" }}
              </td>
              <td>
                <span class="profile-chip" :class="matchBadgeClass(r.match_status)">{{ r.match_status }}</span>
              </td>
              <td class="text-xs text-slate-500">{{ r.remark || "-" }}</td>
            </tr>
            <tr v-if="!gridUnmatchedRows.length">
              <td colspan="7" class="empty-cell" style="color: #16a34a;">🎉 全部包区均已精准匹配</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ==================== 三级：客户级收入变化 ==================== -->
    <div id="sec-customer" v-if="show('revenue') && (revenueLevelTab === 'all' || revenueLevelTab === 'customer')" class="profile-sec-head">
      <span class="profile-sec-no">03</span>
      <h2>三级 · 客户级分月收入变化与签约产出穿透</h2>
    </div>
    <div v-if="show('revenue') && (revenueLevelTab === 'all' || revenueLevelTab === 'customer')" class="profile-sec-sub">
      保留全库 {{ totalCustomerCount }} 家走访客户并按名称匹配《分月收入》真实出账数据（已匹配 {{ matchedCustomerRevCount }} 家，未匹配显示 0）· 支持切换「码号 / 主营 / 码号台阶」口径
    </div>
    <div
      v-if="show('revenue') && drillActiveGrid"
      class="mb-3 px-4 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-sm flex items-center justify-between"
    >
      <span>📦 已从包区「<b>{{ drillActiveGrid }}</b>」穿透过来，当前展示该包区三级客户表全量客户（{{ filteredCustomerRevenues.length }} 家）</span>
      <el-button size="small" text type="primary" @click="clearGridCustomerFilter">清除过滤</el-button>
    </div>

    <div v-if="show('revenue') && (revenueLevelTab === 'all' || revenueLevelTab === 'customer')" class="profile-panel" style="margin-bottom: 24px;">
      <h3 class="flex-wrap gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span>🏢 客户级分月收入与签约产出</span>
          <div class="inline-flex items-center gap-1 ml-1">
            <button
              v-for="mt in customerRevMetricTabs"
              :key="mt.key"
              type="button"
              class="hm-mode-btn"
              :class="{ active: customerRevMetric === mt.key }"
              @click="customerRevMetric = mt.key; customerRevPage = 1"
            >
              {{ mt.label }}
            </button>
          </div>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            全库 {{ totalCustomerCount }} 家 · 已匹配出账 {{ matchedCustomerRevCount }} 家 · 当前筛选 {{ filteredCustomerRevenues.length }} 家
          </span>
          <span v-if="customerRevMetric === 'number'" class="text-[11px] text-amber-600 font-normal">
            (注：码号口径可任选 1-10 月任意两月对比)
          </span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs text-slate-500 font-medium">对比月份：</span>
          <el-select
            v-model="customerRevStartMonth"
            size="small"
            style="width: 112px"
            @change="customerRevPage = 1"
          >
            <el-option
              v-for="m in customerRevAvailableMonths"
              :key="'crs-' + m"
              :label="customerRevMonthLabel(m)"
              :value="m"
            />
          </el-select>
          <span class="text-slate-400 text-xs">→</span>
          <el-select
            v-model="customerRevEndMonth"
            size="small"
            style="width: 112px"
            @change="customerRevPage = 1"
          >
            <el-option
              v-for="m in customerRevAvailableMonths"
              :key="'cre-' + m"
              :label="customerRevMonthLabel(m)"
              :value="m"
            />
          </el-select>
          <el-input
            v-model.trim="customerRevKeyword"
            placeholder="🔍 搜索客户名称 / 地址..."
            clearable
            size="small"
            style="width: 210px"
            @input="customerRevPage = 1"
          />
          <el-select
            v-model="customerRevStreet"
            placeholder="全部街道"
            clearable
            size="small"
            style="width: 120px"
            @change="customerRevPage = 1"
          >
            <el-option
              v-for="st in sortedHeatmapStreets"
              :key="st.name"
              :label="st.name"
              :value="st.name"
            />
          </el-select>
          <el-select
            v-model="customerRevManager"
            placeholder="负责客户经理"
            clearable
            filterable
            size="small"
            style="width: 135px"
            @change="customerRevPage = 1"
          >
            <el-option
              v-for="mgr in heatmapManagerOptions"
              :key="mgr"
              :label="mgr"
              :value="mgr"
            />
          </el-select>
          <el-select
            v-model="customerRevStatusFilter"
            placeholder="全部状态"
            clearable
            size="small"
            style="width: 130px"
            @change="customerRevPage = 1"
          >
            <el-option label="有真实出账收入" value="has_rev" />
            <el-option label="已签单客户" value="contracted" />
            <el-option label="有在手商机" value="clued" />
            <el-option label="环比正增长" value="up" />
            <el-option label="环比回落" value="down" />
          </el-select>
          <el-select
            v-model="customerRevSortKey"
            size="small"
            style="width: 175px"
            @change="handleCustomerRevSortSelect"
          >
            <el-option
              v-for="opt in customerRevSortOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>
          <el-button
            v-if="customerRevKeyword || customerRevStreet || customerRevManager || customerRevStatusFilter"
            size="small"
            @click="resetCustomerRevFilters"
          >
            重置
          </el-button>
          <el-upload
            action="/dev-api/api/v1/profile/import/upload"
            :show-file-list="false"
            accept=".xlsx,.xls,.csv"
            :on-success="handleCustomerRevImportSuccess"
            :on-error="handleCustomerRevImportError"
          >
            <el-button size="small" type="primary" plain>📤 导入客户收入表</el-button>
          </el-upload>
        </div>
      </h3>
      <div style="overflow-x: auto; max-height: 480px; overflow-y: auto;">
        <table class="profile-table customer-rev-table">
          <colgroup>
            <col style="width: 3%;" />
            <col style="width: 15.5%;" />
            <col style="width: 10.5%;" />
            <col style="width: 7%;" />
            <col style="width: 6%;" />
            <col style="width: 6%;" />
            <col style="width: 9%;" />
            <col style="width: 10.5%;" />
            <col style="width: 8%;" />
            <col style="width: 7.5%;" />
            <col style="width: 7.5%;" />
            <col style="width: 9.5%;" />
          </colgroup>
          <thead>
            <tr>
              <th style="white-space: nowrap;">序号</th>
              <th style="white-space: nowrap;">客户名称（点击看360°全景）</th>
              <th style="white-space: nowrap;">街道/等级</th>
              <th style="white-space: nowrap;">挂靠客户经理</th>
              <th class="cursor-pointer select-none" style="text-align: right; white-space: nowrap;" @click="toggleCustomerRevSort('m1')">
                {{ customerRevMonthCols[0] }}(万) {{ customerRevSortIcon('m1') }}
              </th>
              <th class="cursor-pointer select-none" style="text-align: right; white-space: nowrap;" @click="toggleCustomerRevSort('m2')">
                {{ customerRevMonthCols[1] }}(万) {{ customerRevSortIcon('m2') }}
              </th>
              <th class="cursor-pointer select-none" style="text-align: right; white-space: nowrap;" @click="toggleCustomerRevSort('diff')">
                环比变化 {{ customerRevSortIcon('diff') }}
              </th>
              <th class="cursor-pointer select-none" style="text-align: right; white-space: nowrap;" @click="toggleCustomerRevSort('yoyRate')">
                {{ customerRevEndLabel }}主营同比 {{ customerRevSortIcon('yoyRate') }}
              </th>
              <th class="cursor-pointer select-none" style="text-align: right; white-space: nowrap;" @click="toggleCustomerRevSort('totalWan')">
                累计合同额(万) {{ customerRevSortIcon('totalWan') }}
              </th>
              <th class="cursor-pointer select-none" style="white-space: nowrap;" @click="toggleCustomerRevSort('clues')">
                商机/走访 {{ customerRevSortIcon('clues') }}
              </th>
              <th class="cursor-pointer select-none" style="white-space: nowrap;" @click="toggleCustomerRevSort('max_date')">
                最近走访时间 {{ customerRevSortIcon('max_date') }}
              </th>
              <th style="text-align: center; white-space: nowrap;">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(cr, idx) in pagedCustomerRevenues" :key="cr.key || cr.name">
              <td class="text-xs text-slate-400" style="font-size: 11px;">
                {{ (customerRevPage - 1) * customerRevPageSize + idx + 1 }}
              </td>
              <td style="white-space: nowrap;">
                <a
                  href="javascript:void(0)"
                  class="text-blue-600 font-semibold hover:underline"
                  style="white-space: nowrap;"
                  :title="cr.name"
                  @click="openCustomerDetail(cr.name)"
                >
                  {{ cr.name }}
                </a>
              </td>
              <td class="text-xs text-slate-500 whitespace-nowrap">
                {{ cr.street || "-" }}
                <span v-if="cr.customerLevel" class="ml-1 text-slate-400">· {{ cr.customerLevel }}</span>
              </td>
              <td class="whitespace-nowrap" style="width: 1%;">{{ cr.managers?.join("、") || "-" }}</td>
              <td style="text-align: right; font-variant-numeric: tabular-nums;" :title="`${fmtAmount(cr.m1Yuan)} 元`">
                {{ cr.m1.toFixed(2) }}万
              </td>
              <td class="font-bold text-sky-700" style="text-align: right; font-variant-numeric: tabular-nums;" :title="`${fmtAmount(cr.m2Yuan)} 元`">
                {{ cr.m2.toFixed(2) }}万
              </td>
              <td style="text-align: right; white-space: nowrap;">
                <span
                  v-if="cr.revMatched && (cr.m1Yuan !== 0 || cr.m2Yuan !== 0)"
                  class="px-2 py-0.5 rounded text-xs font-semibold"
                  :class="
                    cr.diff > 0
                      ? 'bg-emerald-50 text-emerald-700'
                      : cr.diff < 0
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-slate-100 text-slate-600'
                  "
                  :title="`${diffSign(cr.diffYuan)}${fmtAmount(cr.diffYuan)} 元`"
                >
                  {{ diffSign(cr.diff) }}{{ cr.diff.toFixed(2) }}万
                  <small v-if="cr.diffRate !== null">({{ diffSign(cr.diffRate) }}{{ cr.diffRate }}%)</small>
                </span>
                <span v-else class="text-xs text-slate-400">-</span>
              </td>
              <td style="text-align: right; white-space: nowrap;">
                <span
                  v-if="cr.yoyRate !== null"
                  class="text-xs font-semibold"
                  :style="{ color: diffColor(cr.yoyDiff) }"
                  :title="`去年同期主营 ${fmtAmount(cr.mainPrevYuan)} 元 → ${customerRevEndLabel}主营 ${fmtAmount(cr.mainEndYuan)} 元`"
                >
                  {{ diffSign(cr.yoyRate) }}{{ cr.yoyRate }}%
                </span>
                <span v-else class="text-xs text-slate-400">-</span>
              </td>
              <td class="font-bold text-emerald-700" style="text-align: right;">
                {{ cr.totalWan > 0 ? `${cr.totalWan} 万 (${cr.contracts}笔)` : "0" }}
              </td>
              <td class="text-xs text-slate-500 whitespace-nowrap">{{ cr.clues }}商机 / {{ cr.visits }}走访</td>
              <td class="text-xs text-slate-500 whitespace-nowrap font-mono">{{ cr.max_date || "-" }}</td>
              <td style="text-align: center; white-space: nowrap;">
                <button
                  type="button"
                  class="text-xs text-blue-600 hover:underline font-medium bg-transparent border-0 cursor-pointer"
                  @click="openProductDetail(cr)"
                >
                  看产品 →
                </button>
                <button
                  type="button"
                  class="text-xs text-emerald-600 hover:underline font-medium bg-transparent border-0 cursor-pointer ml-2"
                  @click="openTrendModal('customer', cr.name)"
                >
                  📈 1-10月
                </button>
              </td>
            </tr>
            <tr v-if="!pagedCustomerRevenues.length">
              <td colspan="12" class="text-center text-slate-400 py-6">暂无符合筛选条件的客户记录</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2 mt-3 pt-2 border-t border-slate-100">
        <span class="text-xs text-slate-500">
          提示：所有月度金额均来自 PostgreSQL《分月收入》真实出账表（单位：万元，鼠标悬停可查看精确元），点击表头可自由排序
        </span>
        <el-pagination
          v-model:current-page="customerRevPage"
          v-model:page-size="customerRevPageSize"
          :page-sizes="[100, 300, 500]"
          :total="filteredCustomerRevenues.length"
          layout="total, sizes, prev, pager, next, jumper"
          small
          background
        />
      </div>
    </div>

    <!-- 产品明细弹窗（三级客户收入 sheet 产品层） -->
    <el-dialog
      v-model="productDialogVisible"
      :title="`产品明细 · ${productDialogCustomer}`"
      width="780px"
      append-to-body
    >
      <div v-loading="productDialogLoading" class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center gap-2 text-sm">
          <span class="text-slate-500">对比月份：</span>
          <select v-model="productStartMonth" class="grid-select" style="width: 110px;" @change="loadProductDetail">
            <option v-for="m in productAvailableMonths" :key="'ps-' + m" :value="m">{{ productMonthLabel(m) }}</option>
          </select>
          <span>→</span>
          <select v-model="productEndMonth" class="grid-select" style="width: 110px;" @change="loadProductDetail">
            <option v-for="m in productAvailableMonths" :key="'pe-' + m" :value="m">{{ productMonthLabel(m) }}</option>
          </select>
          <span class="text-xs text-slate-400 ml-2">口径：三级客户收入 sheet（万元）</span>
        </div>

        <table class="profile-table">
          <thead>
            <tr>
              <th>产品 / 收入项</th>
              <th
                v-for="m in productMonths"
                :key="'ph-' + m"
                class="th-sort"
                style="text-align: right;"
                @click="toggleProductSort"
              >
                {{ productMonthLabel(m) }}收入(万) <i>{{ productSortOrder === "desc" ? "↓" : "↑" }}</i>
              </th>
              <th style="text-align: right;">{{ productFirstLabel }}→{{ productLatestLabel }}变化</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in productSortedRows" :key="r.key || r.name">
              <td>
                <b>{{ r.name }}</b>
                <span class="profile-chip ml-1">{{ r.group }}</span>
              </td>
              <td
                v-for="m in productMonths"
                :key="'pv-' + (r.key || r.name) + m"
                style="text-align: right; font-variant-numeric: tabular-nums;"
                :class="{ 'font-semibold text-sky-600': m === productMonths[productMonths.length - 1] }"
              >
                {{ fmtWan1(r.revenues?.[m]) }}
              </td>
              <td style="text-align: right; white-space: nowrap;">
                <span class="font-semibold" :style="{ color: diffColor(r.diff_rev) }">
                  {{ diffSign(r.diff_rev) }}{{ fmtWan1(r.diff_rev) }}
                  <small>（{{ diffSign(r.diff_rate) }}{{ r.diff_rate }}%）</small>
                </span>
              </td>
            </tr>
            <tr v-if="!(productDialogData?.rows || []).length">
              <td :colspan="3 + productMonths.length" class="empty-cell">暂无产品明细</td>
            </tr>
          </tbody>
        </table>
      </div>
    </el-dialog>

    <!-- 章节 05：走访类型分布 -->
    <div v-if="show('funnel')" class="profile-sec-head">
      <span class="profile-sec-no">05</span>
      <h2>走访类型分布</h2>
    </div>
    <div v-if="show('funnel')" class="profile-sec-sub">日常拜访与客情维系为主，商机洽谈占比提升</div>

    <div v-if="show('funnel')" class="profile-panel" style="margin-bottom: 32px;">
      <h3>
        <span>🧭 走访类型分布</span>
        <span class="hint">按走访记录分类统计</span>
      </h3>
      <div class="profile-bars" style="height: 60px; align-items: stretch;">
        <div
          v-for="t in typeList"
          :key="t.name"
          :style="{ flex: t.count || 0.01, background: t.color, borderRadius: '4px', marginRight: '2px' }"
          :title="`${t.name} ${t.count} 次`"
        ></div>
      </div>
      <div class="space-y-1.5 mt-4">
        <div v-for="t in typeList" :key="t.name" class="flex items-center justify-between text-sm">
          <span class="flex items-center gap-2">
            <i :style="{ background: t.color, width: '10px', height: '10px', borderRadius: '2px', display: 'inline-block' }"></i>
            {{ t.name }}
          </span>
          <span class="font-semibold" :style="{ color: t.color }">
            {{ t.count }} 次（{{ t.pct }}%）
          </span>
        </div>
      </div>
    </div>

    <!-- 章节 06：五大工作风格聚类 -->
    <div v-if="show('portrait') && portraitTab === 'manager'" class="profile-sec-head">
      <span class="profile-sec-no">06</span>
      <h2>客户经理五大工作风格聚类</h2>
    </div>
    <div v-if="show('portrait') && portraitTab === 'manager'" class="profile-sec-sub">
      按前 5 项核心能力（勤奋度、客户广度、大客深耕、商机产出、协同协作，不含计划走访）得分最高的一项自动归入对应工作风格
    </div>

    <div v-if="show('portrait') && portraitTab === 'manager'" class="profile-styles-grid" style="margin-bottom: 32px;">
      <div
        v-for="st in styleGroups"
        :key="st.name"
        class="profile-style-card"
        :style="{ borderTopColor: st.color }"
      >
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <h4 style="margin: 0;">{{ st.name }}</h4>
          <span
            class="px-2 py-0.5 rounded-full text-[11px] font-semibold"
            :style="{ background: st.color + '14', color: st.color, border: `1px solid ${st.color}33` }"
          >
            {{ st.rule }}
          </span>
        </div>
        <div class="cnt" style="cursor: pointer;" @click="openStyleMembers(st.name, st.names)">{{ st.names.length }} 名客户经理</div>
        <p>{{ st.desc }}</p>
        <div class="profile-names-wrap">
          <span
            v-for="nm in st.names"
            :key="nm"
            class="name-chip"
            :title="`${nm}：${dimNames[st.dimIndex]}得分最高（${personScoreMap[nm]?.[st.dimIndex] ?? '-'} 分）`"
            @click="openPersonByName(nm)"
          >
            {{ nm }}
          </span>
        </div>
      </div>
    </div>

    <!-- 章节 07：标杆表彰与管理洞察 -->
    <div v-if="show('portrait') && portraitTab === 'manager'" class="profile-sec-head">
      <span class="profile-sec-no">07</span>
      <h2>标杆表彰与管理洞察</h2>
    </div>
    <div v-if="show('portrait') && portraitTab === 'manager'" class="profile-sec-sub">提炼优秀经验树立榜样，同时预警异常走访与赋能需求</div>

    <div v-if="show('portrait') && portraitTab === 'manager'" class="profile-grid-2" style="margin-bottom: 32px;">
      <div class="profile-panel">
        <h3 style="color: #16a34a;">
          <span>🏆 标杆客户经理表彰</span>
          <span class="profile-chip good">最佳实践</span>
        </h3>
        <div class="space-y-3">
          <div
            v-for="p in topPerformers"
            :key="p.name"
            class="p-3 rounded-lg bg-emerald-50/60 border border-emerald-200 flex items-center justify-between cursor-pointer hover:border-emerald-400"
            @click="openPersonModal(p)"
          >
            <div>
              <div class="font-bold text-slate-800">{{ p.name }} <span class="text-xs text-slate-500 font-normal">· {{ p.branch }}</span></div>
              <div class="text-xs text-slate-600 mt-1">{{ p.summary_one_liner || p.comment?.slice(0, 48) + '...' }}</div>
            </div>
            <div class="text-right">
              <div class="text-lg font-bold text-emerald-600">{{ p.total }}分</div>
              <div class="text-xs text-slate-500">{{ p.visits }}访 / {{ p.lead_n }}线索</div>
            </div>
          </div>
        </div>
      </div>

      <div class="profile-panel">
        <h3 style="color: #dc2626;">
          <span>⚠️ 重点关注与辅导建议</span>
          <span class="profile-chip hot">管理预警</span>
        </h3>
        <div class="space-y-3">
          <div
            v-for="p in attentionPerformers"
            :key="p.name"
            class="p-3 rounded-lg bg-rose-50/60 border border-rose-200 flex items-center justify-between cursor-pointer hover:border-rose-400"
            @click="openPersonModal(p)"
          >
            <div>
              <div class="font-bold text-slate-800">{{ p.name }} <span class="text-xs text-slate-500 font-normal">· {{ p.branch }}</span></div>
              <div class="text-xs text-rose-600 mt-1">
                短板维度：{{ formatWeaknesses(p.weaknesses) }}
              </div>
            </div>
            <div class="text-right">
              <div class="text-lg font-bold text-rose-600">{{ p.total }}分</div>
              <div class="text-xs text-slate-500">{{ p.visits }}访 / {{ p.lead_n }}线索</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 章节 08：客户经理全景画像卡片墙 -->
    <div v-if="show('portrait') && portraitTab === 'manager'" class="profile-sec-head">
      <span class="profile-sec-no">08</span>
      <h2>客户经理全景画像卡片墙</h2>
    </div>
    <div v-if="show('portrait') && portraitTab === 'manager'" class="profile-sec-sub">一览每位经理的六维雷达评分、业务标签、核心大客与智能评估建议（支持点击卡片穿透查看详情）</div>

    <!-- 筛选与搜索工具栏 -->
    <div v-if="show('portrait') && portraitTab === 'manager'" class="profile-filterbar">
      <div>
        <label style="font-size: 12px; color: #475569; margin-right: 6px;">支局筛选:</label>
        <select v-model="filters.branch">
          <option value="">全部支局</option>
          <option v-for="b in branchOptions" :key="b" :value="b">{{ b }}</option>
        </select>
      </div>
      <div>
        <label style="font-size: 12px; color: #475569; margin-right: 6px;">综合评级:</label>
        <select v-model="filters.grade">
          <option value="">全部评级</option>
          <option value="A">A 级 (卓越标杆)</option>
          <option value="B">B 级 (良好中坚)</option>
          <option value="C">C 级 (常规达标)</option>
          <option value="D">D 级 (待辅导)</option>
        </select>
      </div>
      <div>
        <label style="font-size: 12px; color: #475569; margin-right: 6px;">工作风格:</label>
        <select v-model="filters.style">
          <option value="">全部风格</option>
          <option value="商机攻坚型">商机攻坚型</option>
          <option value="客情维系型">客情维系型</option>
          <option value="大客深耕型">大客深耕型</option>
          <option value="团队协同型">团队协同型</option>
          <option value="日常勤勉型">日常勤勉型</option>
        </select>
      </div>
      <div>
        <label style="font-size: 12px; color: #475569; margin-right: 6px;">工龄分组:</label>
        <select v-model="filters.tenure">
          <option value="">全部工龄</option>
          <option value="老员工">老员工</option>
          <option value="一年内">一年内</option>
          <option value="半年内">半年内</option>
        </select>
      </div>
      <div style="flex: 1; min-width: 180px; max-width: 260px;">
        <input v-model.trim="filters.keyword" type="text" placeholder="🔍 搜索经理姓名 / 标签..." style="width: 100%;" />
      </div>
      <div>
        <label style="font-size: 12px; color: #475569; margin-right: 6px;">月份筛选:</label>
        <select v-model="filters.month">
          <option value="">全部 (9-12月)</option>
          <option v-for="m in heatmapMonthOptions" :key="m" :value="m">{{ m }} 月度</option>
        </select>
      </div>
      <div class="count">
        当前展示 <b>{{ filteredPeople.length }}</b> / {{ rawPeople.length }} 人
      </div>
    </div>

    <!-- 卡片网格：区域政企支局 / 其他支局 分组展示 -->
    <template v-if="show('portrait') && portraitTab === 'manager'">
      <div v-for="sec in managerPortraitSections" :key="sec.title" class="mb-6">
        <div class="flex items-center justify-between mb-2.5 px-1">
          <div class="text-sm font-bold text-slate-800 flex items-center gap-2">
            <span>{{ sec.title }}</span>
            <span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">{{ sec.items.length }} 人</span>
          </div>
          <span class="text-xs text-slate-500">{{ sec.sub }}</span>
        </div>
        <div class="profile-wall">
          <div
            v-for="p in sec.items"
            :key="p.name"
            class="profile-card"
            @click="openPersonModal(p)"
          >
            <div class="head">
              <div class="profile-avatar">{{ p.name.slice(0, 1) }}</div>
              <div>
                <div class="nm">{{ p.name }}</div>
                <div class="br">{{ p.branch }} · {{ p.cap_tenure_group || '在职' }}</div>
              </div>
              <div class="profile-score-badge">
                <div class="sv">{{ p.total }}</div>
                <div class="profile-grade" :class="p.grade?.color || 'gC'">{{ p.grade?.g || 'C' }}</div>
              </div>
            </div>

            <div class="profile-chips">
              <span
                v-for="(t, i) in (p.tags || []).slice(0, 5)"
                :key="i"
                class="profile-chip"
                :class="{ good: i === 0, hot: i === 1 }"
              >
                {{ t }}
              </span>
            </div>

            <div class="profile-numbers">
              <div class="n"><b>{{ p.visits }}</b><i>走访</i></div>
              <div class="n"><b>{{ p.customers }}</b><i>客户</i></div>
              <div class="n"><b>{{ p.lead_n }}</b><i>线索</i></div>
              <div class="n"><b>{{ p.contract_n }}</b><i>合同</i></div>
              <div class="n"><b>{{ Math.round(p.points_total || 0) }}</b><i>积分</i></div>
              <div class="n"><b>{{ p.daily }}</b><i>日均</i></div>
            </div>

            <div class="profile-dims">
              <div v-for="(dimName, idx) in dimNames" :key="dimName" class="profile-dim">
                <div class="dl">
                  <span class="dn">{{ dimName }}</span>
                  <span class="db"><i :style="{ width: (p.scores?.[idx] || 0) + '%' }"></i></span>
                  <span class="dv">{{ p.scores?.[idx] || 0 }}</span>
                </div>
              </div>
            </div>

            <div class="profile-comment">
              {{ p.comment }}
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- 智企画像（客维CP / 智企工程师六维画像，放在客户经理下方并保留独立 Tab） -->
    <template v-if="show('portrait') && (portraitTab === 'manager' || portraitTab === 'cp')">
      <div
        class="profile-sec-head flex-wrap justify-between gap-2"
        :style="portraitTab === 'manager' ? 'margin-top: 36px;' : ''"
      >
        <div class="flex items-center gap-2.5">
          <span class="profile-sec-no">智企</span>
          <h2>智企画像 · 客维CP（智企工程师）六维数字画像</h2>
        </div>
        <span class="text-xs text-slate-500">六维：包区收入 · CP积分 · 周产能 · 包区自营销占比 · 协同走访 · 续约率（点击卡片查看六维雷达详情）</span>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <div class="profile-kpi-card hl">
          <div class="v">{{ cpProfiles.length }}<small>人</small></div>
          <div class="k">智企工程师人数</div>
        </div>
        <div class="profile-kpi-card">
          <div class="v">{{ (Number(cpKpiSummary.totalCap || 0) / 9).toFixed(2) }}<small>万</small></div>
          <div class="k">周平均产能（9周 · 10/03-12/03）</div>
        </div>
        <div class="profile-kpi-card">
          <div class="v">
            {{ cpKpiSummary.avgSelfRate }}<small>%</small>
          </div>
          <div class="k">分局整体自营销占比</div>
          <div class="text-[11px] text-slate-400 mt-1">
            规则：自营(单宽+高套) ÷ (自营+非自营) = {{ cpKpiSummary.selfCnt }}/{{ cpKpiSummary.totalCnt }}
          </div>
        </div>
        <div class="profile-kpi-card hl">
          <div class="v">{{ cpKpiSummary.overallRenewalRate }}<small>%</small></div>
          <div class="k">包区到期续约率</div>
        </div>
      </div>

      <div class="profile-filterbar">
        <div>
          <span class="text-xs text-slate-500 mr-1">支局：</span>
          <select v-model="cpBranchFilter">
            <option value="">全部支局</option>
            <option v-for="b in cpBranchOptions" :key="b" :value="b">{{ b }}</option>
          </select>
        </div>
        <div>
          <span class="text-xs text-slate-500 mr-1">评级：</span>
          <select v-model="cpGradeFilter">
            <option value="">全部评级</option>
            <option value="A">A级 (综合优秀)</option>
            <option value="B">B级 (综合良好)</option>
            <option value="C">C级 (综合中等)</option>
            <option value="D">D级 (待提升)</option>
          </select>
        </div>
        <div style="flex: 1; min-width: 180px; max-width: 260px;">
          <input v-model.trim="cpKeyword" type="text" placeholder="🔍 搜索 CP 姓名 / 包区网格..." style="width: 100%;" />
        </div>
        <div>
          <span class="text-xs text-slate-500 mr-1">月份：</span>
          <select v-model="cpMonthFilter">
            <option value="">全部 (7-11月)</option>
            <option value="2026-07">2026-07 (7月)</option>
            <option value="2026-08">2026-08 (8月)</option>
            <option value="2026-09">2026-09 (9月)</option>
            <option value="2026-10">2026-10 (10月)</option>
            <option value="2026-11">2026-11 (11月)</option>
          </select>
        </div>
        <div class="count">当前展示 <b>{{ filteredCpProfiles.length }}</b> / {{ cpProfiles.length }} 人</div>
      </div>

      <div class="profile-wall">
        <div
          v-for="cp in filteredCpProfiles"
          :key="cp.name"
          class="profile-card"
          @click="openSubPortraitModal('cp', cp)"
        >
          <div class="head">
            <div class="profile-avatar" style="background: linear-gradient(135deg, #0ea5e9, #2563eb);">{{ cp.name.slice(0, 1) }}</div>
            <div>
              <div class="nm">
                {{ cp.name }}
                <span v-if="cp.paired_managers?.length" class="text-xs font-normal text-slate-500">
                  / {{ cp.paired_managers.join("、") }}
                </span>
              </div>
              <div class="br">{{ cp.branch }} · {{ cp.tenure_group || '智企工程师' }} · {{ cp.grid_count }}网格</div>
            </div>
            <div class="profile-score-badge">
              <div class="sv">{{ cp.total }}</div>
              <div class="profile-grade" :class="cp.grade?.color || 'gC'">{{ cp.grade?.g || 'C' }}</div>
            </div>
          </div>

          <div class="profile-chips">
            <span v-for="(t, i) in (cp.tags || []).slice(0, 4)" :key="i" class="profile-chip" :class="{ good: i === 0 }">{{ t }}</span>
          </div>

          <div class="profile-numbers">
            <div class="n"><b>{{ cp.grid_rev }}万</b><i>包区收入</i></div>
            <div
              class="n"
              :title="
                cp.paired_managers?.length
                  ? `本人 ${cp.self_points ?? 0} + 客户经理(${cp.paired_managers.join('、')}) ${cp.mgr_points ?? 0}`
                  : ''
              "
            >
              <b>{{ Math.round(cp.points || 0) }}</b><i>CP积分</i>
            </div>
            <div class="n"><b>{{ cp.total_cap }}</b><i>周产能(万)</i></div>
            <div class="n"><b>{{ cp.self_rate }}%</b><i>自营销</i></div>
            <div class="n"><b>{{ cp.coop_visits }}</b><i>协同走访</i></div>
            <div class="n"><b>{{ cp.renewal_denom > 0 ? cp.renewal_rate + '%' : '--' }}</b><i>续约率</i></div>
            <div class="n"><b>{{ cp.work_order_total ?? 0 }}</b><i>工单合计</i></div>
          </div>

          <div class="profile-dims">
            <div v-for="(dimName, idx) in cpDimNames" :key="dimName" class="profile-dim">
              <div class="dl">
                <span class="dn">{{ dimName }}</span>
                <span class="db"><i :style="{ width: (cp.scores?.[idx] || 0) + '%' }"></i></span>
                <span class="dv">{{ cp.scores?.[idx] || 0 }}</span>
              </div>
            </div>
          </div>

          <div class="profile-comment">{{ cp.comment }}</div>
        </div>
      </div>
    </template>

    <!-- 支局四维画像 -->
    <template v-if="show('portrait') && portraitTab === 'branch'">
      <div class="profile-sec-head flex-wrap justify-between gap-2">
        <div class="flex items-center gap-2.5 flex-wrap">
          <span class="profile-sec-no">BR</span>
          <h2>支局四维画像（走访 · 线索 · 积分 · 周完成率）</h2>
          <div class="flex items-center gap-1.5 text-xs bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-sm">
            <span class="text-slate-500 font-medium">📅 考核时间段：</span>
            <el-select
              v-model="portraitPeriodFilter"
              size="small"
              style="width: 150px"
              @change="handlePortraitPeriodChange"
            >
              <el-option label="全周期 (09月-12月)" value="" />
              <el-option
                v-for="m in heatmapMonthOptions"
                :key="m"
                :label="`${m} 月度考核`"
                :value="m"
              />
            </el-select>
          </div>
        </div>
        <span class="text-xs text-slate-500">基于 9 大支局基础运营指标综合评分（点击卡片查看四维雷达详情）</span>
      </div>

      <div class="profile-panel" style="overflow-x: auto; margin-bottom: 20px;">
        <table class="profile-table">
          <thead>
            <tr>
              <th style="text-align: left;">支局名称</th>
              <th style="text-align: right;">客户经理</th>
              <th style="text-align: right;">走访总量</th>
              <th style="text-align: right;">人均走访</th>
              <th style="text-align: right;">商机线索</th>
              <th style="text-align: right;">政企积分(万)</th>
              <th style="text-align: right;">周完成率</th>
              <th style="text-align: right;">综合评分</th>
              <th style="text-align: center;">评级</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="b in branchProfiles"
              :key="b.branch"
              class="cursor-pointer hover:bg-blue-50/50"
              @click="openSubPortraitModal('branch', b)"
            >
              <td class="font-semibold text-slate-800" style="text-align: left;">{{ b.branch }}</td>
              <td style="text-align: right;">{{ b.managers }}</td>
              <td style="text-align: right;">{{ b.visits.toLocaleString() }}</td>
              <td class="font-semibold text-blue-600" style="text-align: right;">{{ Math.round(b.avg_visits || 0) }}</td>
              <td style="text-align: right;">{{ b.clues }}</td>
              <td style="text-align: right;">{{ (Number(b.points || 0) / 10000).toFixed(1) }}万</td>
              <td class="font-semibold" :class="b.comp_rate >= 100 ? 'text-emerald-600' : 'text-amber-600'" style="text-align: right;">{{ b.comp_rate }}%</td>
              <td class="font-bold text-slate-800" style="text-align: right;">{{ b.total }}</td>
              <td style="text-align: center;">
                <span class="profile-grade" :class="b.grade?.color || 'gC'">{{ b.grade?.g || 'C' }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="profile-wall">
        <div
          v-for="b in branchProfiles"
          :key="b.branch"
          class="profile-card"
          @click="openSubPortraitModal('branch', b)"
        >
          <div class="head">
            <div class="profile-avatar" style="background: linear-gradient(135deg, #10b981, #059669);">{{ b.branch.slice(0, 1) }}</div>
            <div>
              <div class="nm">{{ b.branch }}</div>
              <div class="br">{{ b.managers }} 名客户经理 · {{ b.customers }} 家覆盖客户</div>
            </div>
            <div class="profile-score-badge">
              <div class="sv">{{ b.total }}</div>
              <div class="profile-grade" :class="b.grade?.color || 'gC'">{{ b.grade?.g || 'C' }}</div>
            </div>
          </div>

          <div class="profile-chips">
            <span v-for="(t, i) in (b.tags || [])" :key="i" class="profile-chip" :class="{ good: i === 0 }">{{ t }}</span>
          </div>

          <div class="profile-numbers" style="grid-template-columns: repeat(4, 1fr);">
            <div class="n"><b>{{ b.avg_visits }}</b><i>人均走访</i></div>
            <div class="n"><b>{{ b.clues }}</b><i>商机线索</i></div>
            <div class="n"><b>{{ Math.round(b.points) }}</b><i>政企积分</i></div>
            <div class="n"><b>{{ b.comp_rate }}%</b><i>周完成率</i></div>
          </div>

          <div class="profile-dims">
            <div v-for="(dimName, idx) in branchDimNames" :key="dimName" class="profile-dim">
              <div class="dl">
                <span class="dn">{{ dimName }}</span>
                <span class="db"><i :style="{ width: (b.scores?.[idx] || 0) + '%' }"></i></span>
                <span class="dv">{{ b.scores?.[idx] || 0 }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- 客维CP / 支局画像详情弹窗 -->
    <el-dialog
      :model-value="!!activeSubPortrait"
      append-to-body
      destroy-on-close
      width="800px"
      :title="activeSubPortrait ? (activeSubPortrait.type === 'cp' ? `🔧 ${activeSubPortrait.item.name} · 客维CP六维数字画像（${activeSubPortrait.item.branch}）` : `🏛️ ${activeSubPortrait.item.branch} · 支局四维画像详情`) : ''"
      @update:model-value="(val: boolean) => { if (!val) activeSubPortrait = null; }"
    >
      <div v-if="activeSubPortrait" class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <div ref="subModalRadarRef" style="width: 100%; height: 280px;"></div>
        </div>
        <div class="space-y-3 text-sm text-slate-700">
          <div class="flex items-center justify-between border-b pb-2">
            <span class="font-bold text-base">综合评分 {{ activeSubPortrait.item.total }} 分</span>
            <span class="profile-grade" :class="activeSubPortrait.item.grade?.color || 'gC'">{{ activeSubPortrait.item.grade?.label || '' }}</span>
          </div>
          <template v-if="activeSubPortrait.type === 'cp'">
            <div class="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-lg">
              <div>包区月收入：<b>{{ activeSubPortrait.item.grid_rev }} 万</b></div>
              <div>CP积分：<b>{{ activeSubPortrait.item.points }} 分</b></div>
              <div>9周产能：<b>{{ activeSubPortrait.item.total_cap }} 万</b></div>
              <div>最新周产能：<b>{{ activeSubPortrait.item.latest_cap }} 万</b></div>
              <div>包区自营销：<b>{{ activeSubPortrait.item.self_rate }}%</b></div>
              <div>协同走访：<b>{{ activeSubPortrait.item.coop_visits }} 次</b></div>
              <div>到期续约率：<b>{{ activeSubPortrait.item.renewal_denom > 0 ? `${activeSubPortrait.item.renewal_rate}% (${activeSubPortrait.item.renewal_ok}/${activeSubPortrait.item.renewal_denom})` : '无到期数据' }}</b></div>
              <div>负责网格数：<b>{{ activeSubPortrait.item.grid_count }} 个</b></div>
            </div>
            <div v-if="activeSubPortrait.item.grid_names?.length" class="text-xs text-slate-600">
              <span class="font-semibold text-slate-700">负责包区：</span>
              <span>{{ activeSubPortrait.item.grid_names.join('、') }}</span>
            </div>
            <div v-if="activeSubPortrait.item.prod_summary" class="text-xs text-slate-600">
              <span class="font-semibold text-slate-700">出单产品结构：</span>
              <span>{{ activeSubPortrait.item.prod_summary }}</span>
            </div>
            <div class="p-2.5 rounded-lg bg-blue-50 text-xs text-blue-800">{{ activeSubPortrait.item.comment }}</div>
          </template>
          <template v-else>
            <div class="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-lg">
              <div>客户经理：<b>{{ activeSubPortrait.item.managers }} 人</b></div>
              <div>覆盖客户：<b>{{ activeSubPortrait.item.customers }} 家</b></div>
              <div>走访总量：<b>{{ activeSubPortrait.item.visits }} 次</b></div>
              <div>人均走访：<b>{{ activeSubPortrait.item.avg_visits }} 次/人</b></div>
              <div>商机线索：<b>{{ activeSubPortrait.item.clues }} 条 ({{ activeSubPortrait.item.clue_per_cap }}/人)</b></div>
              <div>政企积分：<b>{{ activeSubPortrait.item.points }} 分 ({{ activeSubPortrait.item.pts_per_cap }}/人)</b></div>
              <div>周完成率：<b>{{ activeSubPortrait.item.comp_rate }}%</b></div>
              <div>新签合同：<b>{{ activeSubPortrait.item.contracts }} 笔</b></div>
            </div>
          </template>
        </div>
      </div>
    </el-dialog>

    <!-- 个人详细画像弹窗 Modal -->
    <el-dialog
      :model-value="!!activePerson"
      append-to-body
      destroy-on-close
      width="860px"
      :title="activePerson ? `👤 ${activePerson.name} · 个人六维数字画像详情（${activePerson.branch}）` : ''"
      @update:model-value="(val: boolean) => { if (!val) activePerson = null; }"
    >
      <div v-if="activePerson" class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <div ref="modalRadarRef" style="width: 100%; height: 280px;"></div>
        </div>
        <div class="space-y-3 text-sm text-slate-700">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-3">
              <span class="text-2xl font-bold text-blue-600">{{ activePerson.total }} 分</span>
              <span class="profile-grade" :class="activePerson.grade?.color || 'gC'">{{ activePerson.grade?.g }}</span>
              <span class="text-slate-500">{{ activePerson.grade?.label }}</span>
            </div>
            <div v-if="activePersonPairedCps.length" class="flex flex-wrap items-center gap-1.5">
              <span class="text-xs font-semibold text-slate-500">智企画像分：</span>
              <span
                v-for="cp in activePersonPairedCps"
                :key="cp.name"
                class="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"
              >
                {{ cp.name }} {{ cp.total }}分
              </span>
            </div>
          </div>
          <div><b>入职信息：</b>{{ activePerson.cap_hire_date || '-' }} ({{ activePerson.cap_tenure_group }} · {{ activePerson.cap_tenure_years || 0 }}年)</div>
          <div><b>核心数据：</b>走访 {{ activePerson.visits }} 次，覆盖 {{ activePerson.customers }} 家客户，线索 {{ activePerson.lead_n }} 条（{{ Math.round((activePerson.lead_amount || 0)/10000) }}万元），新签合同 {{ activePerson.contract_n }} 笔</div>
          <div>
            <b>重点服务大客：</b>
            <div class="flex flex-wrap gap-1.5 mt-1">
              <span v-for="c in safeTopCustomers(activePerson.top_customers)" :key="c.name" class="profile-chip">
                {{ c.name }} ({{ c.cnt }}次)
              </span>
            </div>
          </div>
          <div class="profile-comment mt-2">{{ activePerson.comment }}</div>
        </div>
      </div>
    </el-dialog>

    <!-- 支局/包区 1-10 月收入趋势折线图弹窗 -->
    <el-dialog
      v-model="trendDialogVisible"
      append-to-body
      width="860px"
      :title="`📈 ${trendDialogTitle} · 2026年 1–10 月收入走势（单位：万元）`"
      @opened="renderTrendChart"
    >
      <div v-loading="trendDialogLoading" class="space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-1.5">
            <button
              v-for="opt in trendMetricTabs"
              :key="opt.key"
              type="button"
              class="hm-mode-btn"
              :class="{ active: trendMetricMode === opt.key }"
              @click="trendMetricMode = opt.key; renderTrendChart()"
            >
              {{ opt.label }}
            </button>
          </div>
          <span class="text-xs text-slate-500">数据来源：《分月收入》表（customer_monthly_revenue）按月实时聚合</span>
        </div>

        <div ref="trendChartRef" style="width: 100%; height: 340px;"></div>

        <div v-if="trendSeries.length" style="overflow-x: auto;">
          <table class="profile-table" style="font-size: 12px;">
            <thead>
              <tr>
                <th style="white-space: nowrap;">口径（万元）</th>
                <th v-for="pt in trendSeries" :key="'th-' + pt.stat_month" style="text-align: right; white-space: nowrap;">
                  {{ pt.label }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><b>主营收入</b></td>
                <td v-for="pt in trendSeries" :key="'m-' + pt.stat_month" style="text-align: right; font-variant-numeric: tabular-nums;">
                  {{ pt.main_wan.toFixed(2) }}
                </td>
              </tr>
              <tr>
                <td><b>码号收入</b></td>
                <td v-for="pt in trendSeries" :key="'n-' + pt.stat_month" style="text-align: right; font-variant-numeric: tabular-nums; color: #0284c7; font-weight: 600;">
                  {{ pt.number_wan.toFixed(2) }}
                </td>
              </tr>
              <tr>
                <td><b>码号台阶</b></td>
                <td v-for="pt in trendSeries" :key="'s-' + pt.stat_month" style="text-align: right; font-variant-numeric: tabular-nums; color: #16a34a;">
                  {{ pt.step_wan.toFixed(2) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </el-dialog>

    <!-- 风格成员名单弹窗 -->
    <el-dialog
      v-model="styleMembersDialog"
      append-to-body
      width="520px"
      :title="`👥 ${styleMembersTitle} · 成员名单（${styleMembersNames.length}人）`"
    >
      <div class="flex flex-wrap gap-2" style="max-height: 420px; overflow: auto;">
        <span
          v-for="nm in styleMembersNames"
          :key="nm"
          class="profile-chip clickable"
          @click="openPersonByName(nm)"
        >{{ nm }}</span>
        <div v-if="!styleMembersNames.length" style="color: #94a3b8; font-size: 13px;">暂无成员</div>
      </div>
    </el-dialog>
    <el-dialog
      v-model="cpEvalDialogVisible"
      append-to-body
      width="500px"
      :title="`⭐ 评价 ${cpEvalForm.targetName}（${cpEvalForm.targetType}）`"
    >
      <div class="space-y-3 text-sm">
        <div>
          <label class="block text-slate-600 mb-1">智企标准动作执行分（勘测/拓扑/回访 0-100）：</label>
          <el-slider v-model="cpEvalForm.stdActionScore" :min="50" :max="100" show-input />
        </div>
        <div>
          <label class="block text-slate-600 mb-1">网运指标联动评分（开通及时率/故障响应 0-100）：</label>
          <el-slider v-model="cpEvalForm.netOpsScore" :min="50" :max="100" show-input />
        </div>
        <div>
          <label class="block text-slate-600 mb-1">客户经理 / CP 协同满意度（0-100）：</label>
          <el-slider v-model="cpEvalForm.cpCollabScore" :min="50" :max="100" show-input />
        </div>
        <div>
          <label class="block text-slate-600 mb-1">标准动作标签：</label>
          <el-input v-model="cpEvalForm.actionTags" placeholder="如：售前勘测规范,装维及时,协同给力" />
        </div>
        <div>
          <label class="block text-slate-600 mb-1">具体评价或改进建议：</label>
          <el-input v-model="cpEvalForm.comment" type="textarea" :rows="2" placeholder="输入对该智企工程师或CP伙伴的评价反馈..." />
        </div>
      </div>
      <template #footer>
        <el-button @click="cpEvalDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitCpEvaluation">提交评价</el-button>
      </template>
    </el-dialog>

    <!-- 智企工单明细弹窗（装机量 / 故障量 / 合计） -->
    <el-dialog
      v-model="workOrderDialogVisible"
      append-to-body
      width="560px"
      :title="activeWorkOrder ? `🔧 ${activeWorkOrder.name} · 智企工单统计详情（${activeWorkOrder.branch}）` : '智企工单统计详情'"
    >
      <div v-if="activeWorkOrder" class="space-y-4">
        <div class="grid grid-cols-3 gap-3 text-center">
          <div class="p-3 rounded-xl bg-sky-50 border border-sky-200">
            <div class="text-2xl font-bold text-sky-700">{{ activeWorkOrder.install }}</div>
            <div class="text-xs text-slate-600 mt-1">装机量</div>
          </div>
          <div class="p-3 rounded-xl bg-amber-50 border border-amber-200">
            <div class="text-2xl font-bold text-amber-700">{{ activeWorkOrder.fault }}</div>
            <div class="text-xs text-slate-600 mt-1">故障量</div>
          </div>
          <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
            <div class="text-2xl font-bold text-emerald-700">{{ activeWorkOrder.total }}</div>
            <div class="text-xs text-slate-600 mt-1">工单合计</div>
          </div>
        </div>

        <div v-if="activeWorkOrder.detail" class="grid grid-cols-2 gap-3 text-xs">
          <div class="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <div class="font-bold text-slate-700 mb-1">📦 装机量构成</div>
            <div class="flex justify-between"><span>新装</span><b>{{ activeWorkOrder.detail.newInstall ?? 0 }}</b></div>
            <div class="flex justify-between"><span>移机</span><b>{{ activeWorkOrder.detail.move ?? 0 }}</b></div>
            <div class="flex justify-between"><span>改产品构件</span><b>{{ activeWorkOrder.detail.modify ?? 0 }}</b></div>
          </div>
          <div class="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <div class="font-bold text-slate-700 mb-1">🛠️ 故障量构成</div>
            <div class="flex justify-between"><span>故障工单</span><b>{{ activeWorkOrder.detail.faultOrder ?? 0 }}</b></div>
            <div class="flex justify-between"><span>感知修复(质差)单</span><b>{{ activeWorkOrder.detail.qualityFix ?? 0 }}</b></div>
            <div class="flex justify-between"><span>体外工单</span><b>{{ activeWorkOrder.detail.externalOrder ?? 0 }}</b></div>
          </div>
        </div>

        <div v-if="activeWorkOrder.portraitScore !== null" class="text-xs text-slate-500 bg-blue-50/70 border border-blue-100 rounded-lg px-3 py-2">
          已纳入智企画像「工单交付」维度评分（占比 20%），当前智企综合画像分：<b class="text-blue-700">{{ activeWorkOrder.portraitScore }} 分</b>
        </div>
      </div>
    </el-dialog>

    <!-- 智企工程师评分规则说明弹窗 -->
    <el-dialog v-model="cpRuleDialogVisible" append-to-body width="580px" title="📊 智企工程师画像评分规则说明">
      <div class="space-y-3 text-xs leading-6 text-slate-700">
        <div class="p-3 rounded-lg bg-slate-50 border border-slate-200">
          <div class="font-bold text-slate-800 mb-1">1. 七维权重构成（合计 100%）</div>
          <div>
            <b>包区收入 20%</b> + <b>协同走访 20%</b> + <b>工单交付 20%</b> + <b>周产能 12%</b> + <b>CP积分 10%</b> + <b>续约率 10%</b> + <b>自营销占比 8%</b>
          </div>
        </div>
        <div class="p-3 rounded-lg bg-blue-50/60 border border-blue-100">
          <div class="font-bold text-blue-900 mb-1">2. 核心维度评分标准与压缩规则</div>
          <ul class="list-disc pl-4 space-y-1">
            <li><b>CP 积分（单月 / 月均）</b>：智企 + 配对客户经理合计 `2,600` 分得 60 分，`≥ 10,500` 分得 100 分（0→2,600 线性 0→60，2,600→10,500 线性 60→100）。</li>
            <li><b>协同走访（单月 / 月均）</b>：每月 `12` 次得 60 分，`≥ 25` 次得 100 分（线性分段）。</li>
            <li><b>工单交付（单月 / 月均）</b>：按日均 5 单 × 22 工作日 = `110` 单/月满分（涵盖全部装机与故障工单类型）。</li>
            <li><b>综合分（20 + 加权分 × 0.72，封顶 89.5 分）</b>：兼顾一线骨干得分与上限区分度，切换月份时 7 维得分与综合分同步按月重算。</li>
          </ul>
        </div>
        <div class="p-3 rounded-lg bg-amber-50/60 border border-amber-100 text-amber-900">
          <div class="font-bold mb-1">3. 工单与 CP 积分分月口径</div>
          <div>支持按月筛选 2026 年 7–11 月装机/故障工单及对应月度 CP 积分（智企工程师本人 + 配对客户经理合计，均来自最新积分汇总表）。</div>
        </div>
      </div>
    </el-dialog>

    <!-- 企业详情弹窗 -->
    <div
      class="profile-modal-overlay"
      :class="{ active: customerDetailVisible }"
      @click.self="customerDetailVisible = false"
    >
      <div v-if="customerDetailVisible" class="profile-modal-content" style="max-width: 1080px;">
        <div class="profile-modal-header">
          <h3>🏢 {{ customerDetail?.customer?.name || "企业详情" }} · 全景明细</h3>
          <button class="profile-modal-close" @click="customerDetailVisible = false">✕</button>
        </div>
        <div class="profile-modal-body">
          <div v-if="customerLoading" class="text-center text-slate-500 py-10">加载中…</div>
          <template v-else-if="customerDetail">
            <div class="text-xs text-slate-500 mb-4">
              地址：{{ customerDetail.customer?.address || "-" }} ｜ 走访
              <b>{{ customerDetail.visits.length }}</b> 次 ｜ 商机
              <b>{{ customerDetail.clues.length }}</b> 条 ｜ 合同
              <b>{{ customerDetail.contracts.length }}</b> 笔（合计
              <b style="color: #16a34a;">
                {{ (Number(customerDetail.contractTotal || 0) / 10000).toFixed(2) }} 万元
              </b>）
            </div>

            <h4 class="font-semibold text-sm mb-2">📄 新签合同明细（{{ customerDetail.contracts.length }}）</h4>
            <div class="overflow-x-auto mb-5">
              <table class="profile-table">
                <thead>
                  <tr>
                    <th>合同编号</th>
                    <th>合同名称</th>
                    <th>合同类型</th>
                    <th>签约金额(元)</th>
                    <th>归档日期</th>
                    <th>客户经理</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(c, i) in customerDetail.contracts" :key="i">
                    <td>{{ c.contractNo || "-" }}</td>
                    <td>{{ c.contractName || "-" }}</td>
                    <td>{{ c.contractType || "-" }}</td>
                    <td class="font-semibold text-emerald-600">{{ Number(c.amount || 0).toLocaleString() }}</td>
                    <td>{{ formatDate(c.archiveDate) }}</td>
                    <td>{{ c.manager || "-" }}</td>
                  </tr>
                  <tr v-if="!customerDetail.contracts.length">
                    <td colspan="6" class="text-center text-slate-400">暂无合同记录</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h4 class="font-semibold text-sm mb-2">💡 商机线索明细（{{ customerDetail.clues.length }}）</h4>
            <div class="overflow-x-auto mb-5 max-h-72 overflow-y-auto">
              <table class="profile-table">
                <thead>
                  <tr>
                    <th>录入日期</th>
                    <th>录入人</th>
                    <th>线索类型</th>
                    <th>年化金额(元)</th>
                    <th>状态</th>
                    <th>线索内容</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(c, i) in customerDetail.clues" :key="i">
                    <td>{{ formatDate(c.clueTime) }}</td>
                    <td>{{ c.manager || "-" }}</td>
                    <td>{{ c.clueType || "-" }}</td>
                    <td class="font-semibold" style="color: #d97706;">
                      {{ Number(c.amount || 0).toLocaleString() }}
                    </td>
                    <td>{{ c.status || "-" }}</td>
                    <td class="text-xs text-slate-500" style="max-width: 320px;">
                      {{ c.content || "-" }}
                    </td>
                  </tr>
                  <tr v-if="!customerDetail.clues.length">
                    <td colspan="6" class="text-center text-slate-400">暂无线索记录</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h4 class="font-semibold text-sm mb-2">🚶 走访记录明细（{{ customerDetail.visits.length }}）</h4>
            <div class="overflow-x-auto max-h-80 overflow-y-auto">
              <table class="profile-table">
                <thead>
                  <tr>
                    <th>走访日期</th>
                    <th>走访人</th>
                    <th>支局</th>
                    <th>走访类型</th>
                    <th>走访内容</th>
                    <th>协同支撑</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(v, i) in customerDetail.visits" :key="i">
                    <td>{{ formatDate(v.visitDate) }}</td>
                    <td>{{ v.manager || "-" }}</td>
                    <td class="text-xs text-slate-500">{{ v.branch || "-" }}</td>
                    <td>{{ v.visitType || "-" }}</td>
                    <td class="text-xs" style="max-width: 360px;">{{ v.content || "-" }}</td>
                    <td class="text-xs text-slate-500">{{ v.coopPersons || "-" }}</td>
                  </tr>
                  <tr v-if="!customerDetail.visits.length">
                    <td colspan="6" class="text-center text-slate-400">暂无走访记录</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import * as echarts from "echarts";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useRoute } from "vue-router";
import { AolongAiAPI } from "@/api/ai";
import { ManagerAPI } from "@/api/manager";
import { ProfileAPI } from "@/api/profile";

const route = useRoute();
const props = defineProps<{ view: "funnel" | "touchpoint" | "revenue" | "portrait" }>();
const show = (...keys: string[]) => keys.includes(props.view);

const loading = ref(false);
const loadError = ref("");
const rawPeople = ref<any[]>([]);
const group = ref<any>({});
const activePerson = ref<any>(null);
const REGIONAL_ZQ_RE = /白杨|下沙政企|西区|东区/;
const managerPortraitSections = computed(() => {
  const reg = filteredPeople.value.filter((p) => REGIONAL_ZQ_RE.test(p.branch || ""));
  const oth = filteredPeople.value.filter((p) => !REGIONAL_ZQ_RE.test(p.branch || ""));
  const out: Array<{ title: string; sub: string; items: any[] }> = [];
  if (reg.length) {
    out.push({
      title: "🏢 区域政企支局（白杨 · 下沙政企 · 西区 · 东区）",
      sub: "含客户经理与智企工程师的区域政企支局",
      items: reg,
    });
  }
  if (oth.length) {
    out.push({
      title: "🏛️ 行客支局",
      sub: "非区域政企支局客户经理",
      items: oth,
    });
  }
  return out;
});
const portraitTab = ref<"manager" | "cp" | "branch">("manager");
const cpDimNames = ["包区收入", "CP积分", "周产能", "自营销占比", "协同走访", "续约率", "工单交付"];
const branchDimNames = ["走访", "线索", "积分", "周完成率"];
const cpBranchFilter = ref("");
const cpGradeFilter = ref("");
const cpKeyword = ref("");
const activeSubPortrait = ref<{ type: "cp" | "branch"; item: any } | null>(null);
const subModalRadarRef = ref<HTMLElement>();
let subModalRadarChart: echarts.ECharts | null = null;

const cpProfiles = computed<any[]>(() => group.value?.cp_profiles || []);
const branchProfiles = computed<any[]>(() => {
  const baseList: any[] = group.value?.branch_profiles || [];
  const ym = portraitPeriodFilter.value;
  const mList: any[] | undefined = ym ? group.value?.branch_by_month?.[ym] : undefined;
  if (!ym || !Array.isArray(mList) || !mList.length) return baseList;

  const baseMap = new Map(baseList.map((b) => [b.branch, b]));
  const maxAvg = Math.max(...mList.map((x) => Number(x["人均"] || 0)), 1);
  const maxClues = Math.max(...mList.map((x) => Number(x["线索"] || 0)), 1);
  const maxPts = Math.max(...mList.map((x) => Number(x["积分"] || 0)), 1);
  const gradeOf = (t: number) =>
    t >= 70
      ? { g: "A", label: "综合优秀", color: "gA" }
      : t >= 55
        ? { g: "B", label: "综合良好", color: "gB" }
        : t >= 40
          ? { g: "C", label: "综合中等", color: "gC" }
          : { g: "D", label: "待提升", color: "gD" };

  return mList
    .map((m) => {
      const br = m["支局"] || "";
      const base = baseMap.get(br) || {};
      const managers = Number(m["人数"] || 0);
      const visits = Number(m["走访量"] || 0);
      const avg_visits = Math.round(Number(m["人均"] || (managers ? visits / managers : 0)));
      const clues = Number(m["线索"] || 0);
      const points = Number(m["积分"] || 0);
      const comp_rate = Number(m["周完成率"] ?? base.comp_rate ?? 0);
      const sVisit = Math.min(100, Math.round((avg_visits / maxAvg) * 1000) / 10);
      const sClue = Math.min(100, Math.round((clues / maxClues) * 1000) / 10);
      const sPts = Math.min(100, Math.round((Math.max(0, points) / maxPts) * 1000) / 10);
      const sComp = Math.min(100, Math.max(0, Math.round(comp_rate * 10) / 10));
      const total = Math.round((sVisit * 0.25 + sClue * 0.25 + sPts * 0.3 + sComp * 0.2) * 10) / 10;
      return {
        ...base,
        branch: br,
        managers,
        visits,
        avg_visits,
        clues,
        points,
        comp_rate,
        scores: [sVisit, sClue, sPts, sComp],
        total,
        grade: gradeOf(total),
      };
    })
    .sort((a, b) => b.total - a.total);
});
const cpBranchOptions = computed<string[]>(() => {
  const s = new Set<string>();
  for (const cp of cpProfiles.value) if (cp.branch) s.add(cp.branch);
  return [...s];
});
const cpMonthFilter = ref("");
const filteredCpProfiles = computed<any[]>(() => {
  const kw = cpKeyword.value.toLowerCase();
  const ym = cpMonthFilter.value || portraitPeriodFilter.value;
  const scorePiecewise = (val: number, passVal: number, fullVal: number) => {
    if (val <= 0) return 0;
    if (val <= passVal) return Math.round((val / passVal) * 600) / 10;
    if (val >= fullVal) return 100;
    return Math.round((60 + ((val - passVal) / (fullVal - passVal)) * 40) * 10) / 10;
  };
  const gradeOf = (t: number) =>
    t >= 70
      ? { g: "A", label: "综合优秀", color: "gA" }
      : t >= 55
        ? { g: "B", label: "综合良好", color: "gB" }
        : t >= 40
          ? { g: "C", label: "综合中等", color: "gC" }
          : { g: "D", label: "待提升", color: "gD" };

  let benchRevMonth = 1;
  if (ym) {
    const revPos = cpProfiles.value
      .map((c) => Number(c.grid_rev_monthly?.[ym] || 0))
      .filter((v) => v > 0)
      .sort((a, b) => a - b);
    if (revPos.length) {
      benchRevMonth = Math.max(revPos[Math.min(revPos.length - 1, Math.floor((revPos.length - 1) * 0.65))], 1);
    }
  }

  return cpProfiles.value
    .filter((cp) => {
      if (cpBranchFilter.value && cp.branch !== cpBranchFilter.value) return false;
      if (cpGradeFilter.value && cp.grade?.g !== cpGradeFilter.value) return false;
      if (kw) {
        const hay = `${cp.name} ${cp.branch} ${(cp.grid_names || []).join(" ")}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    })
    .map((cp) => {
      if (!ym) return cp;
      const pm = cp.points_monthly?.[ym];
      const wm = cp.work_order_monthly?.[ym];
      const gridRev = Number(cp.grid_rev_monthly?.[ym] ?? 0);
      const ptsTotal = pm ? Number(pm.total || 0) : 0;
      const selfPts = pm ? Number(pm.self || 0) : 0;
      const mgrPts = pm ? Number(pm.mgr || 0) : 0;
      const coopCnt = Number(cp.coop_visits_monthly?.[ym] ?? 0);
      const woInstall = wm ? Number(wm.install || 0) : 0;
      const woFault = wm ? Number(wm.fault || 0) : 0;
      const woTotal = wm ? Number(wm.total || 0) : 0;

      const sRev = Math.min(100, Math.round((gridRev / benchRevMonth) * 1000) / 10);
      const sPts = scorePiecewise(ptsTotal, 2600, 10500);
      const sCap = Number(cp.scores?.[2] ?? 0);
      const sSelf = Number(cp.scores?.[3] ?? 0);
      const sCoop = scorePiecewise(coopCnt, 12, 25);
      const sRen = Number(cp.scores?.[5] ?? 0);
      const sWo = Math.round(Math.min(100, Math.max(0, (woTotal / 110) * 100)) * 10) / 10;

      const rawTotal = sRev * 0.2 + sPts * 0.1 + sCap * 0.12 + sSelf * 0.08 + sCoop * 0.2 + sRen * 0.1 + sWo * 0.2;
      const total = Math.round(Math.min(89.5, 20 + rawTotal * 0.72) * 10) / 10;
      const mgrDesc = cp.paired_managers?.length ? `（对应客户经理：${cp.paired_managers.join("、")}）` : "";
      const comment = `${cp.name}${mgrDesc}（${cp.branch}）负责 ${cp.grid_count} 个包区网格，${ym} 月CP积分 ${ptsTotal} 分、工单 ${woTotal} 单（装机${woInstall}/故障${woFault}）、协同走访 ${coopCnt} 次、9周产能 ${cp.total_cap} 万、包区自营销 ${cp.self_rate}%${cp.renewal_denom > 0 ? `、到期续约率 ${cp.renewal_rate}%（${cp.renewal_ok}/${cp.renewal_denom}）` : ""}。`;

      return {
        ...cp,
        grid_rev: gridRev,
        points: ptsTotal,
        self_points: selfPts,
        mgr_points: mgrPts,
        coop_visits: coopCnt,
        work_order_install: woInstall,
        work_order_fault: woFault,
        work_order_total: woTotal,
        scores: [sRev, sPts, sCap, sSelf, sCoop, sRen, sWo],
        total,
        grade: gradeOf(total),
        comment,
      };
    });
});
const cpKpiSummary = computed(() => {
  const list = cpProfiles.value;
  const totalCap = list.reduce((a, x) => a + Number(x.total_cap || 0), 0).toFixed(2);
  const osm = group.value?.overall_self_marketing;
  const avgSelfRate = osm
    ? Number(osm.rate || 0).toFixed(1)
    : (list.length ? (list.reduce((a, x) => a + Number(x.self_rate || 0), 0) / list.length).toFixed(1) : "0.0");
  const selfCnt = Number(osm?.self_cnt || 0);
  const totalCnt = Number(osm?.total_cnt || 0);
  const totDenom = list.reduce((a, x) => a + Number(x.renewal_denom || 0), 0);
  const totOk = list.reduce((a, x) => a + Number(x.renewal_ok || 0), 0);
  const overallRenewalRate = totDenom > 0 ? ((totOk / totDenom) * 100).toFixed(1) : "0.0";
  return { totalCap, avgSelfRate, selfCnt, totalCnt, overallRenewalRate };
});

function switchPortraitTab(tab: "manager" | "cp" | "branch") {
  portraitTab.value = tab;
  if (tab === "manager") {
    void nextTick(() => {
      renderCharts();
      quadrantChart?.resize();
    });
  }
}

// 风格成员名单弹窗
const styleMembersDialog = ref(false);
const styleMembersTitle = ref("");
const styleMembersNames = ref<string[]>([]);
function openStyleMembers(title: string, names: string[]) {
  styleMembersTitle.value = title;
  styleMembersNames.value = names || [];
  styleMembersDialog.value = true;
}

const quadrantChartRef = ref<HTMLElement>();
const modalRadarRef = ref<HTMLElement>();
const leafletMapRef = ref<HTMLElement>();

let quadrantChart: echarts.ECharts | null = null;
let modalRadarChart: echarts.ECharts | null = null;
let qtMap: L.Map | null = null;
let heatLayerGroup: L.LayerGroup | null = null;
// 热力点位：dot 可见圆点、halo 透明点击热区，r 为基准半径（随缩放放大）
let heatCircles: Array<{ dot: L.CircleMarker; halo: L.CircleMarker; r: number }> = [];

/** 保持当前点位大小恒定，地图放大/缩小时不再改变圆点半径 */
function applyHeatZoomScale() {
  if (!qtMap) return;
  for (const item of heatCircles) {
    item.dot.setRadius(item.r);
    item.halo.setRadius(item.r + 6);
  }
}

const heatmapMode = ref<"heat_score" | "visits" | "clues" | "contract_amount">("heat_score");
const heatmapStreetFilter = ref("");
const heatmapManagerFilter = ref("");
const heatmapMonthFilter = ref("");
const heatmapDateRange = ref<[string, string] | null>(null);
const heatmapKeyword = ref("");
const heatmapVisibleCount = ref(0);
const heatmapVisibleVisits = ref(0);
const heatmapModes = [
  { key: "heat_score", label: "🔥 综合热力" },
  { key: "visits", label: "🚶 走访热力" },
  { key: "clues", label: "💼 商机热力" },
  { key: "contract_amount", label: "📝 签约热力" },
] as const;

const heatmapManagerOptions = computed<string[]>(() => {
  const s = new Set<string>();
  for (const p of rawPeople.value) {
    if (p.name) s.add(p.name);
  }
  for (const pt of group.value.qiantang_map_points || []) {
    for (const m of pt.managers || []) {
      if (m) s.add(m);
    }
  }
  return [...s].sort((a, b) => a.localeCompare(b, "zh-CN"));
});

const heatmapMonthOptions = computed<string[]>(() => {
  const avail = group.value.available_months;
  if (Array.isArray(avail) && avail.length > 0) return avail;
  return ["2026-11", "2026-10", "2026-09", "2026-08"];
});

// 4.1 / 4.3 / 4.5 画像对标：动态月份包区增长率着色、绩效沟通时间段、六边形标杆 Top 6
const quadrantGridMonth = ref<string>("");
const quadrantMetricSummary = ref<string>("");
const portraitPeriodFilter = ref<string>("");
const portraitDateRange = ref<[string, string] | null>(null);

const quadrantColorOptions = computed(() => {
  const gd = gridData.value;
  const rawMs: string[] = gd?.available_months?.length ? gd.available_months : (gd?.months || []);
  const ms: string[] = rawMs.filter((m) => m >= "2026-09");
  const labels: Record<string, string> = gd?.month_labels || {};
  const mLabel = (m: string) => labels[m] || m;
  const opts: Array<{ value: string; label: string }> = [];
  if (ms.length >= 2) {
    for (let i = 1; i < ms.length; i++) {
      opts.push({
        value: `growth_pair:${ms[i - 1]}:${ms[i]}`,
        label: `${mLabel(ms[i - 1])}→${mLabel(ms[i])} 环比增长率`,
      });
    }
  }
  for (const m of ms) {
    opts.push({
      value: `rev:${m}`,
      label: `${mLabel(m)} 当月包区收入`,
    });
  }
  return opts;
});

const currentQuadrantColorLabel = computed(() => {
  const hit = quadrantColorOptions.value.find((o) => o.value === quadrantGridMonth.value);
  return hit ? hit.label : "包区收入增长率";
});

const hexagonTopPeople = computed<any[]>(() => {
  if (Array.isArray(group.value.top_hexagon_people) && group.value.top_hexagon_people.length) {
    return group.value.top_hexagon_people;
  }
  return [...rawPeople.value]
    .map((p) => {
      if (p.radar_area !== undefined) return p;
      const sc = p.scores || [0, 0, 0, 0, 0, 0];
      let cross = 0;
      for (let i = 0; i < 6; i++) cross += Number(sc[i] || 0) * Number(sc[(i + 1) % 6] || 0);
      const area = Number(((Math.sqrt(3) / 4) * cross).toFixed(1));
      const pct = Number(((area / 25980.76) * 100).toFixed(1));
      return { ...p, radar_area: area, radar_area_pct: pct };
    })
    .sort((a, b) => (b.radar_area || 0) - (a.radar_area || 0))
    .slice(0, 6);
});

function handlePortraitPeriodChange() {
  const pm = portraitPeriodFilter.value;
  cpMonthFilter.value = ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11"].includes(pm) ? pm : "";
  renderCharts();
}

const dimNames = ["勤奋度", "客户广度", "大客深耕", "商机产出", "协同协作", "计划走访"];

// ===== 新增经营分析模块（周产能 / 支局收入 / 包区网格 / 走访类型） =====
const wcRoleFilter = ref<"all" | "manager" | "engineer">("all");
const wcRoleTabs = computed(() => {
  const byRole = group.value.weekly_capacity?.by_role || {};
  const allN = byRole.all?.ov?.N ?? group.value.weekly_capacity?.ov?.N ?? 0;
  const mgrN = byRole.manager?.ov?.N ?? 0;
  const engN = byRole.engineer?.ov?.N ?? 0;
  return [
    { key: "all", label: `👥 全部 (${allN}人)` },
    { key: "manager", label: `👔 客户经理 (${mgrN}人)` },
    { key: "engineer", label: `🛠️ 智企工程师 (${engN}人)` },
  ] as const;
});

const wc = computed<any>(() => {
  const raw = group.value.weekly_capacity || {};
  const sub = raw.by_role?.[wcRoleFilter.value];
  if (sub) {
    return {
      ...raw,
      weekly: sub.weekly,
      prods: sub.prods,
      ov: sub.ov,
      warn_groups: sub.warn_groups,
    };
  }
  return raw;
});
const dr = computed<any>(() => group.value.district_revenue || {});
const gridData = ref<any>(null);

// 包区网格月份筛选：可选对比区间（默认最近两个月）
const gridStartMonth = ref<string>("");
const gridEndMonth = ref<string>("");
const gridAvailableMonths = computed<string[]>(() => gridData.value?.available_months || gridData.value?.months || []);

// 右侧「各支局产能收入完成率」展示周：默认最新周，点击左表任意周联动切换
const selectedBranchWeek = ref<string>("");
watch(
  dr,
  (v) => {
    if (!selectedBranchWeek.value) {
      const wks = v.weekly_totals?.map((w: any) => w.week) || [];
      selectedBranchWeek.value = wks.length ? wks[wks.length - 1] : v.latest_week || "";
    }
  },
  { immediate: true },
);
const currentBranchRows = computed<any[]>(() => {
  const map = dr.value.branches_by_week || {};
  return map[selectedBranchWeek.value] || dr.value.latest_branches || [];
});

// 默认口径：最近两个月的环比（如 9月→10月）；数据加载后自动校正
watch(
  quadrantColorOptions,
  (opts) => {
    if (!opts.length) return;
    if (opts.some((o) => o.value === quadrantGridMonth.value)) return;
    const pairs = opts.filter((o) => o.value.startsWith("growth_pair:"));
    quadrantGridMonth.value = pairs.length ? pairs[pairs.length - 1].value : opts[opts.length - 1].value;
  },
  { immediate: true },
);

// 3.1 & 3.2 三级收入分层导航（支局级 / 包区级 / 客户级）与客户级收入变化筛选
const revenueLevelTab = ref<"all" | "branch" | "grid" | "customer">("all");
const revenueLevels = [
  { key: "all", label: "📊 全部三级全景" },
  { key: "branch", label: "🏛️ 一级：支局级收入" },
  { key: "grid", label: "📦 二级：包区网格级" },
  { key: "customer", label: "🏢 三级：客户级收入变化" },
] as const;
const customerRevKeyword = ref("");
const customerRevStreet = ref("");
const customerRevManager = ref("");
const customerRevStatusFilter = ref("");
const customerRevMetric = ref<"number" | "main" | "step">("number");
const customerRevMetricTabs = [
  { key: "number", label: "码号收入" },
  { key: "main", label: "主营收入" },
  { key: "step", label: "码号台阶" },
] as const;
// 客户级分月收入：可筛选的起止月份（1-10月全量），默认最近两个月
const customerRevStartMonth = ref<string>("");
const customerRevEndMonth = ref<string>("");
const customerRevAvailableMonths = computed<string[]>(
  () => group.value.rev_available_months || [],
);
const customerRevMonthLabel = (m: string) => {
  if (!m) return "";
  const yy = m.slice(2, 4);
  const mm = Number(m.slice(5, 7));
  return `${yy}年${mm}月`;
};
const customerRevStartLabel = computed(() => customerRevMonthLabel(customerRevStartMonth.value));
const customerRevEndLabel = computed(() => customerRevMonthLabel(customerRevEndMonth.value));
const customerRevMonthCols = computed(() => [
  customerRevStartLabel.value,
  customerRevEndLabel.value,
]);
const customerRevSortField = ref<"totalWan" | "m2" | "m1" | "diff" | "yoyRate" | "clues" | "visits" | "max_date">("m2");
const customerRevSortOrder = ref<"desc" | "asc">("desc");
const customerRevSortKey = ref("m2:desc");
const customerRevPage = ref(1);
const customerRevPageSize = ref(300);

const totalCustomerCount = computed(() => (group.value.qiantang_map_points || []).length);
const matchedCustomerRevCount = computed(() =>
  (group.value.qiantang_map_points || []).filter((p: any) => p.rev_monthly?.matched).length
);

const filteredCustomerRevenues = computed(() => {
  const pts: any[] = drillGridRows.value
    ? drillGridRows.value.map((r: any) => mapDrillRowToItem(r))
    : group.value.qiantang_map_points || [];
  const kw = customerRevKeyword.value.toLowerCase();
  const st = customerRevStreet.value;
  const mgr = customerRevManager.value;
  const statusF = customerRevStatusFilter.value;
  const metric = customerRevMetric.value;
  const field = customerRevSortField.value;
  const dir = customerRevSortOrder.value === "desc" ? -1 : 1;

  const mStart = customerRevStartMonth.value;
  const mEnd = customerRevEndMonth.value;
  return pts
    .map((p) => {
      const totalWan = Number((Number(p.contract_amount || 0) / 10000).toFixed(2));
      const rm = p.rev_monthly;
      const revMatched = Boolean(rm?.matched);
      const metricMap = rm?.[metric] || {};
      const m1Yuan = Number(mStart ? metricMap[mStart] || 0 : 0);
      const m2Yuan = Number(mEnd ? metricMap[mEnd] || 0 : 0);
      const m1 = Number((m1Yuan / 10000).toFixed(2));
      const m2 = Number((m2Yuan / 10000).toFixed(2));
      const diffYuan = Number((m2Yuan - m1Yuan).toFixed(2));
      const diff = Number((diffYuan / 10000).toFixed(2));
      const diffRate = m1Yuan > 0 ? Number(((diffYuan / m1Yuan) * 100).toFixed(1)) : null;

      // 同比：end 月 主营 vs 去年同期（如 2026-10 vs 2025-10）
      const yoyPrevMonth = mEnd ? `${Number(mEnd.slice(0, 4)) - 1}${mEnd.slice(4)}` : "";
      const mainPrevYuan = Number(yoyPrevMonth ? rm?.main?.[yoyPrevMonth] || 0 : 0);
      const mainEndYuan = Number(mEnd ? rm?.main?.[mEnd] || 0 : 0);
      const yoyDiff = Number((mainEndYuan - mainPrevYuan).toFixed(2));
      const yoyRate =
        revMatched && mainPrevYuan > 0 ? Number(((yoyDiff / mainPrevYuan) * 100).toFixed(1)) : null;

      return {
        ...p,
        revMatched,
        customerLevel: rm?.customer_level || "",
        m1,
        m2,
        m1Yuan,
        m2Yuan,
        diff,
        diffYuan,
        diffRate,
        yoyDiff,
        yoyRate,
        mainPrevYuan,
        mainEndYuan,
        totalWan,
      };
    })
    .filter((item) => {
      if (kw) {
        const hitName = (item.name || "").toLowerCase().includes(kw);
        const hitAddr = (item.address || "").toLowerCase().includes(kw);
        if (!hitName && !hitAddr) return false;
      }
      if (st && item.street !== st) return false;
      if (mgr && !(item.managers || []).includes(mgr)) return false;
      if (statusF === "has_rev" && !item.revMatched) return false;
      if (statusF === "contracted" && item.totalWan <= 0) return false;
      if (statusF === "clued" && Number(item.clues || 0) <= 0) return false;
      if (statusF === "up" && item.diff <= 0) return false;
      if (statusF === "down" && item.diff >= 0) return false;
      return true;
    })
    .sort((a, b) => {
      if (field === "yoyRate") {
        const hasA = a.yoyRate !== null && a.yoyRate !== undefined;
        const hasB = b.yoyRate !== null && b.yoyRate !== undefined;
        if (hasA !== hasB) return hasA ? -1 : 1;
        if (hasA && hasB && a.yoyRate !== b.yoyRate) return (Number(a.yoyRate) - Number(b.yoyRate)) * dir;
        return b.m2Yuan - a.m2Yuan || b.visits - a.visits;
      }
      if (field === "max_date") {
        const da = String(a.max_date || "");
        const db = String(b.max_date || "");
        if (da !== db) return da.localeCompare(db) * dir;
        return b.m2Yuan - a.m2Yuan || b.visits - a.visits;
      }
      const va = Number(a[field] ?? 0);
      const vb = Number(b[field] ?? 0);
      if (va !== vb) return (va - vb) * dir;
      return b.m2Yuan - a.m2Yuan || b.totalWan - a.totalWan || b.clues - a.clues || b.visits - a.visits;
    });
});

const pagedCustomerRevenues = computed(() => {
  const start = (customerRevPage.value - 1) * customerRevPageSize.value;
  return filteredCustomerRevenues.value.slice(start, start + customerRevPageSize.value);
});

function handleCustomerRevSortSelect(val: string) {
  const [f, ord] = String(val || "m2:desc").split(":");
  customerRevSortField.value = (f as any) || "m2";
  customerRevSortOrder.value = ord === "asc" ? "asc" : "desc";
  customerRevPage.value = 1;
}

function toggleCustomerRevSort(field: "totalWan" | "m2" | "m1" | "diff" | "yoyRate" | "clues" | "visits" | "max_date") {
  if (customerRevSortField.value === field) {
    customerRevSortOrder.value = customerRevSortOrder.value === "desc" ? "asc" : "desc";
  } else {
    customerRevSortField.value = field;
    customerRevSortOrder.value = "desc";
  }
  customerRevSortKey.value = `${customerRevSortField.value}:${customerRevSortOrder.value}`;
  customerRevPage.value = 1;
}

function customerRevSortIcon(field: string) {
  if (customerRevSortField.value !== field) return "↕";
  return customerRevSortOrder.value === "desc" ? "↓" : "↑";
}

// 排序下拉：把内部字段名（m1/m2…）翻译成中文，升/降序都给出选项，避免下拉框直接显示 m2:asc 这类原始值
const customerRevSortOptions = computed(() => {
  const cols = customerRevMonthCols.value;
  const defs: Array<{ f: string; name: string; ascName?: string }> = [
    { f: "m2", name: `${cols[1]}收入` },
    { f: "m1", name: `${cols[0]}收入` },
    { f: "diff", name: "环比增长额", ascName: "环比回落额" },
    { f: "yoyRate", name: `${cols[1]}主营同比` },
    { f: "totalWan", name: "累计合同额" },
    { f: "clues", name: "商机数量" },
    { f: "visits", name: "走访次数" },
    { f: "max_date", name: "最近走访时间" },
  ];
  const opts: Array<{ value: string; label: string }> = [];
  for (const d of defs) {
    opts.push({ value: `${d.f}:desc`, label: `排序：${d.name} ↓` });
    opts.push({ value: `${d.f}:asc`, label: `排序：${d.ascName || d.name} ↑` });
  }
  return opts;
});

function resetCustomerRevFilters() {
  customerRevKeyword.value = "";
  customerRevStreet.value = "";
  customerRevManager.value = "";
  customerRevStatusFilter.value = "";
  customerRevPage.value = 1;
}

function handleCustomerRevImportSuccess() {
  ElMessage.success("客户级收入数据导入成功，正在刷新全景数据...");
  void loadPortraitData();
}
function handleCustomerRevImportError() {
  ElMessage.warning("请确认上传的客户收入 Excel 表头格式正确");
}

// 5.2 网运指标联动 & 智企工程师 / CP 评价
const cpEvaluations = ref<any[]>([]);
const cpEvalTypeFilter = ref("全部");
const cpEvalBranchFilter = ref("");
const cpEvalMonthFilter = ref("");
const cpEvalPointsSort = ref<"" | "desc" | "asc">("");
const cpEvalDialogVisible = ref(false);
const cpEvalForm = reactive({
  targetName: "",
  targetType: "智企工程师",
  branch: "",
  stdActionScore: 92,
  netOpsScore: 90,
  cpCollabScore: 92,
  actionTags: "售前勘测规范,装维交付准时,包区协同响应快",
  comment: "",
});

const cpEvalBranches = computed(() => {
  const set = new Set<string>();
  for (const x of cpEvaluations.value) {
    const b = String(x.branch || "").trim();
    if (b) set.add(b);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, "zh-CN"));
});

function toggleCpPointsSort() {
  cpEvalPointsSort.value =
    cpEvalPointsSort.value === "" ? "desc" : cpEvalPointsSort.value === "desc" ? "asc" : "";
}

const cpProfileByName = computed(() => {
  const map = new Map<string, any>();
  for (const cp of cpProfiles.value) {
    if (cp?.name) map.set(cp.name, cp);
  }
  return map;
});

const activePersonPairedCps = computed(() => {
  const nm = activePerson.value?.name;
  if (!nm) return [];
  return cpProfiles.value.filter((cp: any) => (cp.paired_managers || []).includes(nm));
});

const filteredCpEvaluations = computed(() => {
  let list = cpEvaluations.value.map((x) => {
    const portrait = cpProfileByName.value.get(x.target_name);
    const ym = cpEvalMonthFilter.value;
    const woMonthly = (x.work_order_monthly || portrait?.work_order_monthly || {})[ym];
    const ptsMonthly = ym ? portrait?.points_monthly?.[ym] : null;
    return {
      ...x,
      paired_managers: portrait?.paired_managers || [],
      work_order_install: ym ? Number(woMonthly?.install || 0) : Number(x.work_order_install ?? portrait?.work_order_install ?? 0),
      work_order_fault: ym ? Number(woMonthly?.fault || 0) : Number(x.work_order_fault ?? portrait?.work_order_fault ?? 0),
      work_order_total: ym ? Number(woMonthly?.total || 0) : Number(x.work_order_total ?? portrait?.work_order_total ?? 0),
      self_points: ym ? Number(ptsMonthly?.self || 0) : (portrait?.self_points ?? Number(x.cp_points || 0)),
      mgr_points: ym ? Number(ptsMonthly?.mgr || 0) : (portrait?.mgr_points ?? 0),
      merged_points: ym
        ? Number(ptsMonthly?.total || 0)
        : (portrait ? Number(portrait.points || 0) : Number(x.cp_points || 0)),
      portrait_score: portrait ? Number(portrait.total || 0) : null,
    };
  });
  if (cpEvalTypeFilter.value !== "全部") {
    list = list.filter((x) => x.target_type === cpEvalTypeFilter.value);
  }
  if (cpEvalBranchFilter.value) {
    list = list.filter((x) => String(x.branch || "").trim() === cpEvalBranchFilter.value);
  }
  if (cpEvalPointsSort.value) {
    const dir = cpEvalPointsSort.value === "desc" ? -1 : 1;
    list = [...list].sort((a, b) => (Number(a.merged_points || 0) - Number(b.merged_points || 0)) * dir);
  }
  return list;
});

const workOrderDialogVisible = ref(false);
const cpRuleDialogVisible = ref(false);
const activeWorkOrder = ref<{
  name: string;
  branch: string;
  install: number;
  fault: number;
  total: number;
  detail: any;
  portraitScore: number | null;
} | null>(null);

function openWorkOrderModal(cp: any) {
  activeWorkOrder.value = {
    name: cp.target_name || cp.name,
    branch: cp.branch || "-",
    install: Number(cp.work_order_install || 0),
    fault: Number(cp.work_order_fault || 0),
    total: Number(cp.work_order_total || 0),
    detail: cp.work_order_detail || null,
    portraitScore: cp.portrait_score ?? null,
  };
  workOrderDialogVisible.value = true;
}

function openCpEvalModal(cp: any) {
  cpEvalForm.targetName = cp.target_name;
  cpEvalForm.targetType = cp.target_type;
  cpEvalForm.branch = cp.branch;
  cpEvalForm.stdActionScore = Number(cp.std_action_score || 92);
  cpEvalForm.netOpsScore = Number(cp.net_ops_score || 90);
  cpEvalForm.cpCollabScore = Number(cp.cp_collab_score || 92);
  cpEvalForm.actionTags = cp.action_tags || "";
  cpEvalForm.comment = "";
  cpEvalDialogVisible.value = true;
}

async function submitCpEvaluation() {
  try {
    cpEvaluations.value = await AolongAiAPI.rateCpEvaluation({ ...cpEvalForm });
    cpEvalDialogVisible.value = false;
    ElMessage.success(`已保存对 ${cpEvalForm.targetName} 的评价`);
  } catch {
    ElMessage.error("保存评价失败");
  }
}
// 企业详情弹窗
const customerDetailVisible = ref(false);
const customerDetail = ref<any>(null);
const customerLoading = ref(false);
let markerSeq = 0;

async function openCustomerDetail(name: string) {
  customerDetailVisible.value = true;
  customerLoading.value = true;
  customerDetail.value = null;
  try {
    customerDetail.value = await ProfileAPI.getCustomerDetail(name);
  } catch (e) {
    customerDetail.value = { customer: { name }, contracts: [], clues: [], visits: [] };
  } finally {
    customerLoading.value = false;
  }
}
// 包区网格明细：三标签页 + 支局/关键词前端过滤（一次请求全量数据）
const gridView = ref<"grids" | "managers">("grids");
const gridTabs = [
  { key: "grids", label: "📦 按包区网格视图" },
  { key: "managers", label: "👤 按客户经理汇总" },
] as const;
const gridBranch = ref("");
const gridKeyword = ref("");

// 「增长 / 下滑」筛选：保留原系统 8月→10月增长热力 / 下滑热力 的过滤口径（去掉地图，仅留筛选）
const gridTrend = ref<"all" | "up" | "down">("all");
const gridTrendOptions = [
  { key: "all", label: "全部" },
  { key: "up", label: "📈 增长" },
  { key: "down", label: "📉 下滑" },
] as const;

// 表头点击排序：key 为空表示默认按末月收入倒序；"diff"/"rate" 为变化额/变化率
const gridSortKey = ref<string>("");
const gridSortOrder = ref<"desc" | "asc">("desc");

// 切换「增长 / 下滑」：同时自动按变化额排序（增长降序、下滑升序，最明显的排最前）
function setGridTrend(key: "all" | "up" | "down") {
  gridTrend.value = key;
  if (key === "all") {
    gridSortKey.value = "";
    gridSortOrder.value = "desc";
  } else {
    gridSortKey.value = "diff";
    gridSortOrder.value = key === "up" ? "desc" : "asc";
  }
}

function setGridSort(key: string) {
  if (gridSortKey.value === key) {
    gridSortOrder.value = gridSortOrder.value === "desc" ? "asc" : "desc";
  } else {
    gridSortKey.value = key;
    gridSortOrder.value = "desc";
  }
}
function gridSortIcon(key: string) {
  if (gridSortKey.value !== key) return "↕";
  return gridSortOrder.value === "desc" ? "↓" : "↑";
}
function gridRowValue(r: any, key: string): number {
  if (key === "diff") return Number(r.diff_rev ?? managerTrendDiff(r));
  if (key === "rate") return Number(r.diff_rate || 0);
  if (key === "alloc") {
    const months = gridMonths.value;
    return Number(r.alloc_revenues?.[months[months.length - 1]] || 0);
  }
  return Number(r.revenues?.[key] || 0);
}
function applyGridSort(rows: any[]) {
  const months = gridMonths.value;
  const key = gridSortKey.value || months[months.length - 1] || "";
  const dir = gridSortOrder.value === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => (gridRowValue(a, key) - gridRowValue(b, key)) * dir);
}
function matchGridTrend(r: any) {
  if (gridTrend.value === "up") return Number(r.diff_rev || 0) > 0;
  if (gridTrend.value === "down") return Number(r.diff_rev || 0) < 0;
  return true;
}
function managerTrendDiff(m: any) {
  const months = gridMonths.value;
  if (!months.length) return 0;
  const first = Number(m.revenues?.[months[0]] || 0);
  const last = Number(m.revenues?.[months[months.length - 1]] || 0);
  return Number((last - first).toFixed(2));
}
function matchManagerTrend(m: any) {
  const d = managerTrendDiff(m);
  if (gridTrend.value === "up") return d > 0;
  if (gridTrend.value === "down") return d < 0;
  return true;
}

function formatDate(v: any) {
  if (!v) return "-";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const warnGroupMeta = [
  { key: "A", label: "未满180天未破零", color: "#dc2626", desc: "入职<180天且本月产能为0，需重点带教帮扶" },
  { key: "B", label: "一年内新入", color: "#d97706", desc: "入职180天~1年且本月产能为0，观察拜访与转化" },
  { key: "C", label: "老员工断崖式流失", color: "#7c3aed", desc: "低于本人历史周均底线且较上月降幅≥3.5万、骤降超80%（高于本人均值豁免）" },
  { key: "D", label: "长期零产能待续", color: "#0891b2", desc: "连续两月产能为0（10月及11月均无产出），需访谈确认" },
];

const selectedTouchpointWeek = ref<string>("");

const activeTouchpointWeekObj = computed(() => {
  const list: any[] = wc.value.weekly || [];
  if (!list.length) return null;
  if (selectedTouchpointWeek.value) {
    const found = list.find((x) => x.lab === selectedTouchpointWeek.value);
    if (found) return found;
  }
  // 默认优先选中最近一个完整周（如 11/21-11/27），若仅1周则选最后一周
  return list.length >= 2 ? list[list.length - 2] : list[list.length - 1];
});

const activeTouchpointProds = computed(() => {
  const wk = activeTouchpointWeekObj.value;
  if (wk?.prods?.length) return wk.prods;
  return wc.value.prods || [];
});

const hasActiveTouchpointProds = computed(() =>
  activeTouchpointProds.value.some((p: any) => Number(p.v || 0) > 0),
);

const touchpointWeeksWithProds = computed(() =>
  (wc.value.weekly || []).filter((w: any) => (w.prods || []).some((p: any) => Number(p.v || 0) > 0)),
);

const activeWeekManagerList = computed(() =>
  (activeTouchpointWeekObj.value?.people_list || []).filter((mp: any) => mp.role !== "智企工程师"),
);

const activeWeekEngineerList = computed(() =>
  (activeTouchpointWeekObj.value?.people_list || []).filter((mp: any) => mp.role === "智企工程师"),
);

const wcSubTitle = computed(() => {
  const list = wc.value.weekly || [];
  const ov = wc.value.ov || {};
  const span = list.length ? `${list[0].lab} ~ ${list[list.length - 1].lab}` : "";
  return `${span} · 全员 ${ov.N ?? 0} 人（客/智 ${ov.kjN ?? 0}/${ov.zqN ?? 0}）· ${list.length || 0} 周累计 ${ov.t6 ?? 0} 万 · 上周完整周 ${ov.latest ?? 0} 万（环比 ${ov.mom ?? 0}%）`;
});

function weeklyBarPct(v: number) {
  const list = wc.value.weekly || [];
  const max = Math.max(...list.map((x: any) => Number(x.tot || 0)), 1);
  return Math.round((Number(v || 0) / max) * 100);
}

const typeColors = ["#2563eb", "#22c55e", "#f59e0b", "#a855f7", "#94a3b8", "#ef4444"];
const typeList = computed(() => {
  const t = group.value.types || {};
  const total = Object.values(t).reduce((s: number, v: any) => s + Number(v || 0), 0) || 1;
  return Object.entries(t)
    .map(([name, count], i) => ({
      name,
      count: Number(count || 0),
      pct: Math.round((Number(count || 0) / total) * 1000) / 10,
      color: typeColors[i % typeColors.length],
    }))
    .sort((a, b) => b.count - a.count);
});

const gridLatestMonthLabel = computed(() => {
  const months = gridData.value?.months || [];
  return months.length ? gridData.value?.month_labels?.[months[months.length - 1]] || "" : "";
});
const gridFirstMonthLabel = computed(() => {
  const months = gridData.value?.months || [];
  return months.length ? gridData.value?.month_labels?.[months[0]] || "" : "";
});
const gridMonths = computed<string[]>(() => gridData.value?.months || []);
function gridMonthLabel(m: string) {
  return gridData.value?.month_labels?.[m] || m;
}

function fmtAmount(v: any) {
  return Number(v || 0).toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
function fmtWan(v: any) {
  return (Number(v || 0) / 10000).toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
// 万元口径 · 保留一位小数（用于包区/产品明细等金额列）
function fmtWan1(v: any) {
  return (Number(v || 0) / 10000).toLocaleString("zh-CN", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}
function drillToGridBranch(branch: string) {
  gridBranch.value = branch;
  gridView.value = "grids";
  revenueLevelTab.value = "grid";
}
function diffColor(v: any) {
  const n = Number(v || 0);
  return n > 0 ? "#16a34a" : n < 0 ? "#dc2626" : "#64748b";
}
function diffSign(v: any) {
  const n = Number(v || 0);
  return n > 0 ? "+" : "";
}
function matchBadgeClass(status: string) {
  if (status === "精准匹配") return "good";
  // 模糊匹配不算匹配，与未匹配同色，统一提示需人工核对
  if (status === "仅映射表") return "mapped";
  return "hot";
}

const gridKeywordLc = computed(() => gridKeyword.value.trim().toLowerCase());

function matchKeyword(fields: (string | null | undefined)[]) {
  const kw = gridKeywordLc.value;
  if (!kw) return true;
  return fields.some((f) => (f || "").toLowerCase().includes(kw));
}
function managerHit(managers: any[]) {
  return (managers || []).some((m) => matchKeyword([m.manager, m.manager_code]));
}

const gridDetailRows = computed(() =>
  applyGridSort(
    [...(gridData.value?.grid_rows || [])].filter(
      (r: any) =>
        (!gridBranch.value || r.branch === gridBranch.value) &&
        matchGridTrend(r) &&
        (!gridKeywordLc.value ||
          matchKeyword([r.branch, r.grid_name, r.area_id]) ||
          managerHit(r.managers)),
    ),
  ),
);

const gridManagerRows = computed(() =>
  applyGridSort(
    [...(gridData.value?.manager_rows || [])]
      .filter((m: any) => !gridBranch.value || m.branch === gridBranch.value)
      .filter(matchManagerTrend)
      .filter((m: any) =>
        !gridKeywordLc.value
          ? true
          : matchKeyword([m.branch, m.manager, m.manager_code]) ||
            (m.grids || []).some((g: any) => matchKeyword([g.grid_name, g.area_id])),
      ),
  ),
);

const gridUnmatchedRows = computed(() =>
  applyGridSort(
    [...(gridData.value?.unmatched_rows || [])]
      .filter((r: any) => !gridBranch.value || r.branch === gridBranch.value)
      .filter((r: any) =>
        !gridKeywordLc.value
          ? true
          : matchKeyword([r.branch, r.grid_name, r.area_id, r.remark, r.match_status]) ||
            managerHit(r.managers),
      ),
  ),
);

function safeTopCustomers(raw: any): Array<{ name: string; cnt: number }> {
  if (Array.isArray(raw)) return raw.slice(0, 6);
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.slice(0, 6);
    } catch {
      return [];
    }
  }
  return [];
}

function openPersonByName(target: any) {
  const name = typeof target === "string" ? target : target?.name;
  const p = rawPeople.value.find((x: any) => x.name === name);
  if (p) {
    void openPersonModal(p);
    return;
  }
  if (target && typeof target === "object") {
    void openPersonModal({
      name: target.name,
      branch: target.branch || "-",
      total: 0,
      grade: { g: "D", label: "待激活", color: "gD" },
      scores: [0, 0, 0, 0, 0, 0],
      visits: 0,
      customers: 0,
      lead_n: 0,
      lead_amount: 0,
      contract_n: 0,
      cap_hire_date: target.hire_date || "-",
      cap_tenure_group: target.tenure_group || "-",
      cap_tenure_years: target.tenure_years || 0,
      top_customers: [],
      comment: `暂无走访/商机明细记录；触点产能 ${target.prev_month_label || "上月"} ${target.prev_month ?? 0} 万 → ${target.curr_month_label || "本月"} ${target.curr_month ?? 0} 万（月环比 ${target.month_mom ?? 0}%）。`,
    });
  }
}

// 计数提示：当前筛选下显示多少条 / 共多少，并给出全量增长·下滑包区数
const gridCountText = computed(() => {
  const all = gridData.value?.grid_rows || [];
  const upTotal = all.filter((r: any) => Number(r.diff_rev || 0) > 0).length;
  const downTotal = all.filter((r: any) => Number(r.diff_rev || 0) < 0).length;
  const shown =
    gridView.value === "managers"
      ? gridManagerRows.value.length
      : gridView.value === "unmatched"
        ? gridUnmatchedRows.value.length
        : gridDetailRows.value.length;
  const total =
    gridView.value === "managers"
      ? (gridData.value?.manager_rows || []).length
      : gridView.value === "unmatched"
        ? (gridData.value?.unmatched_rows || []).length
        : all.length;
  return `当前 ${shown} / 共 ${total} 条 · 全区增长 ${upTotal} 个 · 下滑 ${downTotal} 个`;
});

// ===== 三级收入下钻：包区 → 客户（以三级客户表全量为主体），客户 → 产品（弹窗） =====
// 下钻时以该包区的全量客户为主体；未下钻时沿用全库走访客户表
const drillGridRows = ref<any[] | null>(null);
const drillActiveGrid = ref("");

const visitedPointMap = computed(() => {
  const map = new Map<string, any>();
  for (const p of group.value.qiantang_map_points || []) {
    const k = String(p.name || "").trim();
    if (k && !map.has(k)) map.set(k, p);
  }
  return map;
});

// 把「三级客户表」下钻行映射成客户表所需的行结构，并合并走访/商机/合同信息
function mapDrillRowToItem(r: any) {
  const monthly = r.monthly || {};
  const name = String(r.name || "").trim();
  const visited = visitedPointMap.value.get(name);
  return {
    key: r.key || name,
    name,
    address: visited?.address || "",
    street: visited?.street || "",
    managers: r.manager ? [r.manager] : visited?.managers || [],
    visits: visited?.visits || 0,
    clues: visited?.clues || 0,
    contracts: visited?.contracts || 0,
    contract_amount: visited?.contract_amount || 0,
    max_date: visited?.max_date || "",
    min_date: visited?.min_date || "",
    months: visited?.months || [],
    rev_monthly: {
      matched: true,
      customer_level: r.customer_level || "",
      grid_name: drillActiveGrid.value,
      vip_card: r.vip_card || "",
      main: buildMonthMap(monthly, "main"),
      number: buildMonthMap(monthly, "number"),
      step: buildMonthMap(monthly, "step"),
    },
  };
}

/** 将 { stat_month: { main/number/step } } 摊平成 { '2026-01': 值 } */
function buildMonthMap(monthly: Record<string, any>, key: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [m, v] of Object.entries(monthly || {})) {
    out[m] = Number(v?.[key] || 0);
  }
  return out;
}

const productDialogVisible = ref(false);
const productDialogLoading = ref(false);
const productDialogCustomer = ref("");
const productDialogData = ref<any>(null);
const productStartMonth = ref<string>("");
const productEndMonth = ref<string>("");

const productMonths = computed<string[]>(() => productDialogData.value?.months || []);
const productAvailableMonths = computed<string[]>(() => productDialogData.value?.available_months || []);
function productMonthLabel(m: string) {
  return productDialogData.value?.month_labels?.[m] || m;
}
const productFirstLabel = computed(() => (productMonths.value.length ? productMonthLabel(productMonths.value[0]) : ""));
const productLatestLabel = computed(() =>
  productMonths.value.length ? productMonthLabel(productMonths.value[productMonths.value.length - 1]) : ""
);
// 产品明细按金额排序（升降序）
const productSortOrder = ref<"desc" | "asc">("desc");
function productSortValue(r: any): number {
  const months = productMonths.value;
  const last = months[months.length - 1];
  return Number(r.revenues?.[last] || 0);
}
function toggleProductSort() {
  productSortOrder.value = productSortOrder.value === "desc" ? "asc" : "desc";
}
const productSortedRows = computed(() => {
  const rows: any[] = productDialogData.value?.rows || [];
  const dir = productSortOrder.value === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => (productSortValue(a) - productSortValue(b)) * dir);
});

// 包区 → 客户：取该网格在「三级客户收入 sheet」中的全量客户作为客户表主体
async function drillGridToCustomers(gridName: string) {
  drillActiveGrid.value = gridName;
  try {
    const d: any = await ProfileAPI.getRevenueDrill({
      level: "customer",
      grid: gridName,
      start: gridStartMonth.value || undefined,
      end: gridEndMonth.value || undefined,
    });
    drillGridRows.value = d?.rows || [];
  } catch {
    drillGridRows.value = [];
  }
  customerRevPage.value = 1;
  revenueLevelTab.value = "customer";
  await nextTick();
  document.getElementById("sec-customer")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function clearGridCustomerFilter() {
  drillGridRows.value = null;
  drillActiveGrid.value = "";
  customerRevPage.value = 1;
}

// 客户 → 产品：弹窗展示该客户在「三级客户收入 sheet」中的产品明细
async function openProductDetail(cr: any) {
  productDialogCustomer.value = cr.name;
  productDialogVisible.value = true;
  productDialogData.value = null;
  productStartMonth.value = gridStartMonth.value || "";
  productEndMonth.value = gridEndMonth.value || "";
  await loadProductDetail();
}

async function loadProductDetail() {
  productDialogLoading.value = true;
  try {
    const d: any = await ProfileAPI.getRevenueDrill({
      level: "product",
      customer: productDialogCustomer.value,
      start: productStartMonth.value || undefined,
      end: productEndMonth.value || undefined,
    });
    productDialogData.value = d;
    if (!productStartMonth.value && d?.months?.length >= 2) {
      productStartMonth.value = d.months[0];
      productEndMonth.value = d.months[d.months.length - 1];
    }
  } catch {
    productDialogData.value = { rows: [], months: [], available_months: [], month_labels: {} };
  } finally {
    productDialogLoading.value = false;
  }
}


const trendDialogVisible = ref(false);
const trendDialogLoading = ref(false);
const trendDialogTitle = ref("");
const trendSeries = ref<any[]>([]);
const trendMetricMode = ref<"all" | "main" | "number" | "step">("all");
const trendMetricTabs = [
  { key: "all", label: "全部三口径对比" },
  { key: "main", label: "主营收入" },
  { key: "number", label: "码号收入" },
  { key: "step", label: "码号台阶" },
] as const;
const trendChartRef = ref<HTMLElement | null>(null);
let trendChartInst: echarts.ECharts | null = null;

async function openTrendModal(scopeType: "branch" | "grid" | "customer", target: string, displayTitle?: string) {
  trendDialogTitle.value = displayTitle || target;
  trendDialogVisible.value = true;
  trendDialogLoading.value = true;
  trendSeries.value = [];
  try {
    const res: any = await ProfileAPI.getRevenueDrill({
      level: "trend",
      branch: scopeType === "branch" ? target : undefined,
      grid: scopeType === "grid" ? target : undefined,
      customer: scopeType === "customer" ? target : undefined,
    });
    trendSeries.value = res?.series || [];
  } catch {
    trendSeries.value = [];
  } finally {
    trendDialogLoading.value = false;
    await nextTick();
    renderTrendChart();
  }
}

function renderTrendChart() {
  if (!trendDialogVisible.value || !trendChartRef.value) return;
  if (!trendChartInst) trendChartInst = echarts.init(trendChartRef.value);
  const rows = trendSeries.value || [];
  const xLabels = rows.map((r) => r.label);
  const mode = trendMetricMode.value;
  const allSeries = [
    {
      key: "main",
      name: "主营收入(万)",
      color: "#2563eb",
      data: rows.map((r) => r.main_wan),
    },
    {
      key: "number",
      name: "码号收入(万)",
      color: "#0ea5e9",
      data: rows.map((r) => r.number_wan),
    },
    {
      key: "step",
      name: "码号台阶(万)",
      color: "#16a34a",
      data: rows.map((r) => r.step_wan),
    },
  ];
  const activeSeries = mode === "all" ? allSeries : allSeries.filter((s) => s.key === mode);
  trendChartInst.setOption(
    {
      tooltip: { trigger: "axis" },
      legend: { top: 0, data: activeSeries.map((s) => s.name) },
      grid: { left: 52, right: 24, top: 38, bottom: 28 },
      xAxis: { type: "category", data: xLabels, boundaryGap: false },
      yAxis: { type: "value", name: "万元", splitLine: { lineStyle: { type: "dashed", color: "#e2e8f0" } } },
      series: activeSeries.map((s) => ({
        name: s.name,
        type: "line",
        smooth: true,
        symbolSize: 7,
        itemStyle: { color: s.color },
        lineStyle: { width: 2.5, color: s.color },
        label: { show: activeSeries.length === 1, position: "top", fontSize: 11 },
        data: s.data,
      })),
    },
    true,
  );
  trendChartInst.resize();
}

const filters = reactive({
  branch: "",
  grade: "",
  style: "",
  tenure: "",
  keyword: "",
  month: "",
});

const funnelMonthFilter = ref("");
const funnelMonthOptions = computed(() =>
  Object.keys(group.value.funnel_by_month || {}).sort(),
);
const activeFunnelStats = computed(() => {
  const m = funnelMonthFilter.value;
  const sub = m ? group.value.funnel_by_month?.[m] : null;
  if (sub) return sub;
  return {
    total_visits: group.value.total_visits || 0,
    customers: group.value.customers || 0,
    people: group.value.people || 0,
    photo_rate: group.value.photo_rate || 0,
    coop_rate: group.value.coop_rate || 0,
    lead_total: group.value.lead_detail?.total || 0,
    contract_total: group.value.contract_detail?.total || 0,
    total_points: group.value.points_detail?.total_points || group.value.points_detail?.total || 0,
  };
});

const avgVisitsPerPerson = computed(() => {
  const p = activeFunnelStats.value.people || 0;
  const v = activeFunnelStats.value.total_visits || 0;
  return p > 0 ? Math.round(v / p) : 0;
});

const gradeDistText = computed(() => {
  const d = group.value.grade_dist || {};
  const cnt = (v: any) => (typeof v === "object" && v !== null ? (v.count ?? 0) : (v ?? 0));
  return `A:${cnt(d.A)} / B:${cnt(d.B)} / C:${cnt(d.C)} / D:${cnt(d.D)}`;
});

const branchOptions = computed(() => {
  return Array.from(new Set(rawPeople.value.map((p) => p.branch).filter(Boolean)));
});

const filteredPeople = computed(() => {
  const ym = filters.month;
  return rawPeople.value
    .filter((p) => {
      if (filters.branch && p.branch !== filters.branch) return false;
      if (filters.grade && p.grade?.g !== filters.grade) return false;
      if (filters.style && !(p.tags || []).some((t: string) => t.includes(filters.style.replace("型", ""))))
        return false;
      if (filters.tenure && p.cap_tenure_group !== filters.tenure) return false;
      if (filters.keyword) {
        const kw = filters.keyword.toLowerCase();
        const hitName = (p.name || "").toLowerCase().includes(kw);
        const hitTag = (p.tags || []).some((t: string) => t.toLowerCase().includes(kw));
        if (!hitName && !hitTag) return false;
      }
      if (portraitPeriodFilter.value) {
        const pym = portraitPeriodFilter.value;
        const firstYm = String(p.first || "").slice(0, 7);
        const lastYm = String(p.last || "").slice(0, 7);
        if (firstYm && lastYm && (pym < firstYm || pym > lastYm)) return false;
      }
      if (portraitDateRange.value && portraitDateRange.value.length === 2) {
        const [dStart, dEnd] = portraitDateRange.value;
        const pFirst = String(p.first || "0000-00-00");
        const pLast = String(p.last || "9999-12-31");
        if (pLast < dStart || pFirst > dEnd) return false;
      }
      return true;
    })
    .map((p) => {
      if (!ym) return p;
      const mm = p.monthly_metrics?.[ym];
      return {
        ...p,
        visits: Number(mm?.visits || 0),
        lead_n: Number(mm?.clues || 0),
        points_total: Number(mm?.points || 0),
      };
    });
});

const funnelSteps = computed(() => {
  const f = group.value.funnel || {};
  const sub = funnelMonthFilter.value ? group.value.funnel_by_month?.[funnelMonthFilter.value] : null;
  const vCust = sub ? (sub.customers || 1) : (f.visited_customers || group.value.customers || 1);
  const cCust = sub ? (sub.clued_customers || 0) : (f.clued_customers || 0);
  const ctrCust = sub ? (sub.contracted_customers || 0) : (f.contracted_customers || 0);
  const ctrAmt = sub ? Number(sub.contract_amount_wan ?? 0) : Number(f.contracted_amount_wan ?? 0);
  const ctrNum09 = Number(f.contracted_number_09_wan ?? 0);
  const ctrMain10 = Number(f.contracted_main_10_wan ?? 0);
  const ctrStep10 = Number(f.contracted_step_10_wan ?? 0);
  const ctrMatched = Number(f.contracted_rev_matched ?? 0);
  return [
    { label: "1. 走访覆盖客户数", value: vCust, pct: 100, color: "#2563eb", revBadges: [] as any[] },
    {
      label: "2. 转化产生商机客户",
      value: cCust,
      pct: Math.min(100, Math.round((cCust / vCust) * 1000) / 10),
      color: "#d97706",
      revBadges: [] as any[],
    },
    {
      label: "3. 转化结果",
      value: ctrCust,
      pct: Math.min(100, Math.round((ctrCust / vCust) * 1000) / 10),
      barWidth: Math.max(15, Math.min(100, Math.round((ctrCust / vCust) * 1000) / 10)),
      hideCount: true,
      color: "#16a34a",
      revBadges: [
        {
          text: `新签合同额 ${ctrAmt} 万`,
          cls: "bg-emerald-50 text-emerald-700 border border-emerald-200",
          tip: `这 ${ctrCust} 家走访转新签客户的累计合同金额`,
        },
        {
          text: `9月码号 ${ctrNum09} 万`,
          cls: "bg-sky-50 text-sky-700 border border-sky-200",
          tip: `其中 ${ctrMatched}/${ctrCust} 家在《分月收入》表匹配到真实出账记录`,
        },
        {
          text: `10月主营 ${ctrMain10} 万`,
          cls: "bg-indigo-50 text-indigo-700 border border-indigo-200",
          tip: `其中 ${ctrMatched}/${ctrCust} 家匹配客户 2026年10月主营收入合计（10月码号台阶 ${ctrStep10} 万）`,
        },
      ],
    },
  ];
});

const hourBars = computed(() => {
  const hrsObj = group.value.hour;
  if (!hrsObj || typeof hrsObj !== "object") return [];
  const entries = Array.isArray(hrsObj)
    ? hrsObj.map((x: any) => [String(x.hour ?? x[0]), Number(x.count ?? x[1] ?? 0)])
    : Object.entries(hrsObj).map(([k, v]) => [k, Number(v || 0)]);
  entries.sort((a, b) => Number(a[0]) - Number(b[0]));
  const max = Math.max(...entries.map(([, c]) => Number(c)), 1);
  return entries.map(([h, count]) => {
    const pct = Math.max(4, Math.round((Number(count) / max) * 100));
    return { label: `${h}时`, count: Number(count), pct, isPeak: pct >= 75 };
  });
});

const weekBars = computed(() => {
  const wksObj = group.value.week;
  if (!wksObj || typeof wksObj !== "object") return [];
  const order = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
  const entries = Array.isArray(wksObj)
    ? wksObj.map((x: any) => [String(x.day ?? x[0]), Number(x.count ?? x[1] ?? 0)])
    : order.filter((d) => d in wksObj).map((d) => [d, Number(wksObj[d] || 0)]);
  const max = Math.max(...entries.map(([, c]) => Number(c)), 1);
  return entries.map(([day, count]) => {
    const pct = Math.max(4, Math.round((Number(count) / max) * 100));
    return { label: String(day), count: Number(count), pct, isPeak: pct >= 80 };
  });
});

const branchBattleMonthFilter = ref("");
const branchBattleMonthOptions = computed(() =>
  Object.keys(group.value.branch_by_month || {}).sort(),
);

const branchList = computed(() => {
  const ym = branchBattleMonthFilter.value;
  const list = ym && Array.isArray(group.value.branch_by_month?.[ym])
    ? group.value.branch_by_month[ym]
    : (Array.isArray(group.value.branch) ? group.value.branch : []);
  const totalV = list.reduce((acc: number, x: any) => acc + Number(x["走访量"] ?? x.visits ?? 0), 0) || 1;
  return list.map((b: any) => {
    const visits = Number(b["走访量"] ?? b.visits ?? 0);
    const people = Number(b["人数"] ?? b.people ?? 0);
    return {
      name: b["支局"] ?? b.name ?? "-",
      people,
      visits,
      avg_visits: Math.round(Number(b["人均"] ?? (people ? visits / people : 0))),
      leads: b["线索"] ?? b.leads ?? 0,
      contracts: b["合同数"] ?? b.contracts ?? 0,
      points: b["积分"] ?? b.points ?? 0,
      comp_rate: b["周完成率"] ?? b.comp_rate ?? 0,
      sharePct: Math.round((visits / totalV) * 1000) / 10,
    };
  });
});

// 五大工作风格定义：按能力维度评分主导项命名（去掉"计划走访"，剩 5 个维度）
const styleDefs = [
  { name: "勤奋广覆型", dimIndex: 0, color: "#2563eb", rule: "分类原因：「勤奋度」得分最高", desc: "勤奋度 = 活跃天数(60%) + 日均走访次数(40%)。外勤走访频次高、出勤活跃，保持稳定触达节奏。" },
  { name: "广度拓客型", dimIndex: 1, color: "#16a34a", rule: "分类原因：「客户广度」得分最高", desc: "客户广度 = 独立拜访客户家数（2~77家线性打分）。覆盖客户面最广，善于开拓与维系多元客群。" },
  { name: "大客深耕型", dimIndex: 2, color: "#d97706", rule: "分类原因：「大客深耕」得分最高", desc: "大客深耕 = 回头客/复访率（多次走访同一客户占比）。集中精力深耕核心规上企业与大客户。" },
  { name: "商机攻坚型", dimIndex: 3, color: "#7c3aed", rule: "分类原因：「商机产出」得分最高", desc: "商机产出 = 线索率(20%) + 线索数(20%) + 年化金额(15%) + 新签合同(20%) + 政企积分(25%)。" },
  { name: "协同协作型", dimIndex: 4, color: "#0891b2", rule: "分类原因：「协同协作」得分最高", desc: "协同协作 = 协同走访率（带智企/支局领导/专家联合拜访占比）。协同作战能力突出。" },
];

const personScoreMap = computed<Record<string, number[]>>(() => {
  const m: Record<string, number[]> = {};
  for (const p of rawPeople.value) {
    if (p?.name) m[p.name] = p.scores || [];
  }
  return m;
});

// 每人唯一主风格：能力维度中分数最高的那一维（平票取靠前维度）
const styleOfPerson = computed<Record<string, number>>(() => {
  const map: Record<string, number> = {};
  for (const p of rawPeople.value) {
    const sc = p.scores || [];
    let best = -1;
    let bestVal = -Infinity;
    for (let i = 0; i < styleDefs.length; i++) {
      const v = Number(sc[styleDefs[i].dimIndex] || 0);
      if (v > bestVal) {
        bestVal = v;
        best = styleDefs[i].dimIndex;
      }
    }
    map[p.name] = best;
  }
  return map;
});

const styleGroups = computed(() =>
  styleDefs
    .map((s) => ({
      ...s,
      names: rawPeople.value
        .filter((p) => styleOfPerson.value[p.name] === s.dimIndex)
        .map((p) => p.name),
    }))
    .filter((s) => s.names.length > 0),
);

// 软归类（可属多个风格）：某维度能力评分 >= 60 即具备该风格，用于韦恩图
const styleVennMembers = computed(() =>
  styleDefs.map((s) => ({
    ...s,
    names: rawPeople.value
      .filter((p) => Number((p.scores || [])[s.dimIndex] || 0) >= 60)
      .map((p) => p.name),
  })),
);

// 韦恩图布局：5 圆花瓣式（圆心在正五边形顶点），圆大小按人数
const vennLayout = computed(() => {
  const members = styleVennMembers.value;
  const counts = members.map((m) => m.names.length);
  const maxC = Math.max(...counts, 1);
  const cx = 300;
  const cy = 210;
  const d = 95;
  const circles = members.map((m, i) => {
    const ang = ((-90 + i * 72) * Math.PI) / 180;
    const x = cx + d * Math.cos(ang);
    const y = cy + d * Math.sin(ang);
    const r = 58 + (m.names.length / maxC) * 26;
    return { ...m, x: +x.toFixed(1), y: +y.toFixed(1), r: +r.toFixed(1), count: m.names.length };
  });
  // 相邻两圆交集人数（标注在圆心连线中点）
  const pairs: any[] = [];
  for (let i = 0; i < circles.length; i++) {
    const a = circles[i];
    const b = circles[(i + 1) % circles.length];
    const both = a.names.filter((n) => b.names.includes(n));
    pairs.push({
      a: a.name,
      b: b.name,
      count: both.length,
      x: +((a.x + b.x) / 2).toFixed(1),
      y: +((a.y + b.y) / 2).toFixed(1),
    });
  }
  return { circles, pairs };
});

function formatWeaknesses(ws: any[]) {
  if (!Array.isArray(ws) || ws.length === 0) return "产出与覆盖待提升";
  return ws
    .map((w) => (typeof w === "string" ? w : `${w.dim}${w.desc ? "：" + w.desc : ""}`))
    .slice(0, 2)
    .join("；");
}

const topPerformers = computed(() =>
  [...rawPeople.value].sort((a, b) => (b.total || 0) - (a.total || 0)).slice(0, 5),
);
const attentionPerformers = computed(() =>
  [...rawPeople.value].sort((a, b) => (a.total || 0) - (b.total || 0)).slice(0, 5),
);

const quadrantCounts = computed(() => {
  const c = group.value.quadrant_meta?.counts;
  if (c) return c;
  return {
    white: rawPeople.value.filter((p) => p.quadrant === "white").length,
    black: rawPeople.value.filter((p) => p.quadrant === "black").length,
    grey_busy: rawPeople.value.filter((p) => p.quadrant === "grey_busy").length,
    grey_potential: rawPeople.value.filter((p) => p.quadrant === "grey_potential").length,
  };
});

const sortedHeatmapStreets = computed(() => {
  const list = [...(group.value.qiantang_heatmap || [])];
  const key = heatmapMode.value;
  return list.sort((a: any, b: any) => Number(b[key] || 0) - Number(a[key] || 0));
});

function renderCharts() {
  if (quadrantChartRef.value) {
    if (quadrantChart && quadrantChart.getDom() !== quadrantChartRef.value) {
      quadrantChart.dispose();
      quadrantChart = null;
    }
    if (!quadrantChart) quadrantChart = echarts.init(quadrantChartRef.value);

    // 4.1 动态支持相邻月环比增长率（默认最近两月）/ 单月包区收入
    const managerGridRevMap = new Map<string, number>();
    const managerGridGrowthMap = new Map<string, number>();
    const gd = gridData.value;
    const rawGMonths: string[] = gd?.available_months?.length ? gd.available_months : (gd?.months || []);
    const gMonths: string[] = rawGMonths.filter((m) => m >= "2026-09");
    const latestMonth = gMonths.length ? gMonths[gMonths.length - 1] : "";
    const firstMonth = gMonths.length ? gMonths[0] : "";

    const modeVal =
      quadrantGridMonth.value ||
      (gMonths.length >= 2 ? `growth_pair:${gMonths[gMonths.length - 2]}:${gMonths[gMonths.length - 1]}` : "");
    const isGrowthMode = !modeVal.startsWith("rev:");
    let fromMonth = firstMonth;
    let toMonth = latestMonth;
    if (modeVal.startsWith("growth_pair:")) {
      const parts = modeVal.split(":");
      fromMonth = parts[1] || firstMonth;
      toMonth = parts[2] || latestMonth;
    } else if (modeVal.startsWith("rev:")) {
      toMonth = modeVal.slice(4) || latestMonth;
      const idx = gMonths.indexOf(toMonth);
      fromMonth = idx > 0 ? gMonths[idx - 1] : firstMonth;
    }

    if (gd?.manager_rows && latestMonth) {
      const aggFrom = new Map<string, number>();
      const aggTo = new Map<string, number>();
      for (const mr of gd.manager_rows) {
        const rFrom = Number(mr.revenues?.[fromMonth] ?? 0);
        const rTo = Number(mr.revenues?.[toMonth] ?? 0);
        aggFrom.set(mr.manager, (aggFrom.get(mr.manager) || 0) + rFrom);
        aggTo.set(mr.manager, (aggTo.get(mr.manager) || 0) + rTo);
        managerGridRevMap.set(mr.manager, (managerGridRevMap.get(mr.manager) || 0) + rTo);
      }
      for (const [mName, vFrom] of aggFrom.entries()) {
        const vTo = aggTo.get(mName) || 0;
        const rate = vFrom > 0 ? Number((((vTo - vFrom) / vFrom) * 100).toFixed(1)) : vTo > 0 ? 100 : 0;
        managerGridGrowthMap.set(mName, rate);
      }
    }

    const activePeopleList = rawPeople.value.filter((p) => {
      if (portraitPeriodFilter.value) {
        const ym = portraitPeriodFilter.value;
        const firstYm = String(p.first || "").slice(0, 7);
        const lastYm = String(p.last || "").slice(0, 7);
        if (firstYm && lastYm && (ym < firstYm || ym > lastYm)) return false;
      }
      if (portraitDateRange.value && portraitDateRange.value.length === 2) {
        const [dStart, dEnd] = portraitDateRange.value;
        const pFirst = String(p.first || "0000-00-00");
        const pLast = String(p.last || "9999-12-31");
        if (pLast < dStart || pFirst > dEnd) return false;
      }
      return true;
    });

    const selectedMonths: string[] = (() => {
      if (modeVal.startsWith("growth_pair:")) return [fromMonth, toMonth].filter(Boolean);
      if (modeVal.startsWith("rev:")) return [toMonth].filter(Boolean);
      return gMonths.length ? gMonths : [];
    })();

    const hasMonthlyMetrics = activePeopleList.some(
      (p) => p.monthly_metrics && Object.keys(p.monthly_metrics).length > 0,
    );

    const periodStats = activePeopleList.map((p) => {
      let periodVisits = Number(p.visits || 0);
      let periodClues = Number(p.lead_n || 0);
      let periodPoints = Number(p.points_total || 0);
      if (hasMonthlyMetrics && selectedMonths.length) {
        periodVisits = 0;
        periodClues = 0;
        periodPoints = 0;
        for (const ym of selectedMonths) {
          const m = p.monthly_metrics?.[ym];
          if (m) {
            periodVisits += Number(m.visits || 0);
            periodClues += Number(m.clues || 0);
            periodPoints += Number(m.points || 0);
          }
        }
      }
      return { p, periodVisits, periodClues, periodPoints };
    });

    const hasPeriodPoints = periodStats.some((x) => x.periodPoints > 0);
    const vVals = periodStats.map((x) => x.periodVisits);
    const lVals = periodStats.map((x) => x.periodClues);
    const minV = vVals.length ? Math.min(...vVals) : 0;
    const maxV = vVals.length ? Math.max(...vVals) : 1;
    const minL = lVals.length ? Math.min(...lVals) : 0;
    const maxL = lVals.length ? Math.max(...lVals) : 1;
    const linScale = (v: number, mn: number, mx: number) =>
      mx > mn ? Number((((v - mn) / (mx - mn)) * 100).toFixed(1)) : 50;

    const scoredStats = periodStats.map((x) => ({
      ...x,
      dilScore: Number(
        (linScale(x.periodVisits, minV, maxV) * 0.6 + linScale(x.periodClues, minL, maxL) * 0.4).toFixed(1),
      ),
    }));
    const sortedDil = [...scoredStats].map((x) => x.dilScore).sort((a, b) => a - b);
    const dilMid = sortedDil.length
      ? sortedDil.length % 2 === 1
        ? sortedDil[Math.floor(sortedDil.length / 2)]
        : Number(((sortedDil[sortedDil.length / 2 - 1] + sortedDil[sortedDil.length / 2]) / 2).toFixed(1))
      : 50;

    const lowX = scoredStats
      .filter((x) => x.dilScore < dilMid)
      .sort((a, b) => a.dilScore - b.dilScore || a.periodVisits - b.periodVisits || a.periodClues - b.periodClues);
    const highX = scoredStats
      .filter((x) => x.dilScore >= dilMid)
      .sort((a, b) => a.dilScore - b.dilScore || a.periodVisits - b.periodVisits || a.periodClues - b.periodClues);
    const dynamicQxMap = new Map<string, number>();
    lowX.forEach((x, i) => {
      dynamicQxMap.set(x.p.name, Number((6.0 + ((i + 0.5) / lowX.length) * 41.0).toFixed(1)));
    });
    highX.forEach((x, i) => {
      dynamicQxMap.set(x.p.name, Number((53.0 + ((i + 0.5) / highX.length) * 41.0).toFixed(1)));
    });

    const basePts = scoredStats.map(({ p, periodVisits, periodClues, periodPoints }) => {
      const realY = hasPeriodPoints ? Number(periodPoints.toFixed(1)) : Number(p.points_total || 0);
      const gridRev = Number((managerGridRevMap.get(p.name) ?? 0).toFixed(0));
      const growthRate = managerGridGrowthMap.get(p.name) ?? 0;
      const colorMetric = isGrowthMode ? growthRate : gridRev;
      // 4.2 周赛预估绩效奖励（优先读取导入的 manager_reward_estimates 表，保留 2 位小数；随考核/着色月份切换）
      let activeRewardMonth = "";
      if (portraitPeriodFilter.value && /^\d{4}-\d{2}$/.test(portraitPeriodFilter.value)) {
        activeRewardMonth = portraitPeriodFilter.value;
      } else if (typeof quadrantGridMonth.value === "string") {
        if (quadrantGridMonth.value.startsWith("rev:")) {
          activeRewardMonth = quadrantGridMonth.value.slice(4);
        } else if (quadrantGridMonth.value.startsWith("growth_pair:")) {
          const parts = quadrantGridMonth.value.split(":");
          activeRewardMonth = parts[2] || parts[1] || "";
        } else if (/^\d{4}-\d{2}$/.test(quadrantGridMonth.value)) {
          activeRewardMonth = quadrantGridMonth.value;
        }
      }
      const monthReward =
        activeRewardMonth && p.est_rewards_by_month && p.est_rewards_by_month[activeRewardMonth] !== undefined
          ? Number(p.est_rewards_by_month[activeRewardMonth])
          : p.est_reward !== null && p.est_reward !== undefined
            ? Number(p.est_reward)
            : null;
      const estRewardMonth =
        activeRewardMonth && p.est_rewards_by_month && p.est_rewards_by_month[activeRewardMonth] !== undefined
          ? activeRewardMonth
          : (p.est_reward_month || "");
      const estReward =
        monthReward !== null
          ? Number(monthReward.toFixed(2))
          : Math.round(
              Number(p.total || 0) * 12 +
                Number(p.contract_n || 0) * 350 +
                Math.min(1500, realY * 0.08) +
                Math.max(-400, Number(p.branch_reward || 0) * 0.12),
            );
      const dynQx = hasMonthlyMetrics && selectedMonths.length
        ? (dynamicQxMap.get(p.name) ?? 50)
        : (p.qx !== undefined ? p.qx : (p.diligence_score ?? 50));
      return {
        name: p.name,
        value: [
          dynQx,
          Number(Math.sqrt(Math.max(0, realY)).toFixed(3)),
        ],
        realY,
        periodVisits,
        periodClues,
        gridRev,
        growthRate,
        colorMetric,
        estReward,
        estRewardMonth,
        raw: p,
      };
    });

    const realYVals = basePts.map((pt) => pt.realY).sort((a, b) => a - b);
    const yMid = realYVals.length
      ? realYVals.length % 2 === 1
        ? realYVals[Math.floor(realYVals.length / 2)]
        : Number(((realYVals[realYVals.length / 2 - 1] + realYVals[realYVals.length / 2]) / 2).toFixed(1))
      : 0;
    const rawYMax = realYVals.length ? realYVals[realYVals.length - 1] : 100;
    const yMidPlot = Number(Math.sqrt(Math.max(0, yMid)).toFixed(3));
    const yMaxPlot = Math.max(20, Math.ceil((Math.sqrt(Math.max(0, rawYMax)) * 1.08) / 10) * 10);

    // 使用分位排名映射颜色，确保切换任意月份/环比增长率时散点深浅变化清晰直观
    const nonZeroMetrics = basePts
      .map((pt) => pt.colorMetric)
      .filter((v) => (isGrowthMode ? v !== 0 : v > 0))
      .sort((a, b) => a - b);
    const rewardVals = basePts.map((pt) => pt.estReward);
    const minReward = rewardVals.length ? Math.min(...rewardVals) : 0;
    const maxReward = rewardVals.length ? Math.max(...rewardVals, 1) : 1;

    if (gd?.manager_rows?.length) {
      if (isGrowthMode) {
        const upCnt = basePts.filter((x) => x.growthRate > 0).length;
        const downCnt = basePts.filter((x) => x.growthRate < 0).length;
        const avgGr = basePts.length
          ? (basePts.reduce((s, x) => s + x.growthRate, 0) / basePts.length).toFixed(1)
          : "0.0";
        quadrantMetricSummary.value = `正增长 ${upCnt}人 / 下滑 ${downCnt}人 · 均值 ${Number(avgGr) >= 0 ? "+" : ""}${avgGr}%`;
      } else {
        const totWan = (basePts.reduce((s, x) => s + x.gridRev, 0) / 10000).toFixed(1);
        const maxWan = (Math.max(...basePts.map((x) => x.gridRev), 0) / 10000).toFixed(1);
        quadrantMetricSummary.value = `当月合计 ${totWan}万 · 单人最高 ${maxWan}万`;
      }
    }

    // 四象限分色：右上绿(双高标杆)、左上蓝(存量大单)、右下橙(勤跑待转化)、左下红(双低预警)，颜色由浅到深代表指标由低到高
    const QUAD_PALETTES: Record<string, [[number, number, number], [number, number, number]]> = {
      tr: [[134, 239, 172], [21, 128, 61]],   // 绿：#86efac -> #15803d
      tl: [[147, 197, 253], [29, 78, 216]],   // 蓝：#93c5fd -> #1d4ed8
      br: [[251, 146, 60], [154, 52, 18]],    // 亮橙 -> 深焦橙：#fb923c -> #9a3412
      bl: [[244, 63, 94], [136, 19, 55]],     // 鲜玫红 -> 深酒红：#f43f5e -> #881337
    };
    const rampQuadColor = (quadKey: string, t: number) => {
      const [c0, c1] = QUAD_PALETTES[quadKey] || QUAD_PALETTES.tr;
      const k = Math.min(1, Math.max(0, t));
      return `rgb(${Math.round(c0[0] + (c1[0] - c0[0]) * k)}, ${Math.round(c0[1] + (c1[1] - c0[1]) * k)}, ${Math.round(c0[2] + (c1[2] - c0[2]) * k)})`;
    };

    const computeColor = (ptData: any) => {
      if (!gd?.manager_rows?.length) return "#cbd5e1";
      const val = Number(ptData?.colorMetric || 0);
      // 无收入 / 无环比数据：统一浅灰，与彩色气泡明确区分
      if (!isGrowthMode && val <= 0) return "#cbd5e1";
      if (isGrowthMode && val === 0 && ptData?.gridRev <= 0) return "#cbd5e1";
      let t = 0.5;
      if (nonZeroMetrics.length > 1) {
        let rank = 0;
        for (let i = 0; i < nonZeroMetrics.length; i++) {
          if (val >= nonZeroMetrics[i]) rank = i;
        }
        t = rank / (nonZeroMetrics.length - 1);
      }
      const vx = Number(ptData?.value?.[0] ?? 0);
      const vy = Number(ptData?.value?.[1] ?? 0);
      const qKey = vx >= 50 ? (vy >= yMidPlot ? "tr" : "br") : (vy >= yMidPlot ? "tl" : "bl");
      return rampQuadColor(qKey, t);
    };

    const computeSize = (ptData: any) => {
      const rw = Number(ptData?.estReward || 0);
      const linear = maxReward > minReward ? (rw - minReward) / (maxReward - minReward) : 0.5;
      const clamped = Math.min(1, Math.max(0, linear));
      // 最小保证 12px 清晰可点，最大 36px（既不会太小，又能明显区分大小层级）
      return Math.round(12 + Math.pow(clamped, 0.95) * 24);
    };

    // 直接将 itemStyle.color 和 symbolSize 绑定在每个数据节点上，强制 ECharts 每次切换立即重绘颜色与标签
    const pts = basePts.map((pt) => {
      const tagText = isGrowthMode
        ? pt.growthRate !== 0
          ? `${pt.growthRate > 0 ? "+" : ""}${pt.growthRate}%`
          : ""
        : pt.gridRev > 0
          ? `${(pt.gridRev / 10000).toFixed(1)}万`
          : "";
      return {
        ...pt,
        displayLabel: tagText ? `${pt.name} (${tagText})` : pt.name,
        symbolSize: computeSize(pt),
        itemStyle: {
          color: computeColor(pt),
          borderColor: "#ffffff",
          borderWidth: 1.5,
        },
      };
    }).sort((a, b) => Number(b.raw?.total || 0) - Number(a.raw?.total || 0));

    quadrantChart.setOption(
      {
        backgroundColor: "transparent",
        tooltip: {
          trigger: "item",
          formatter: (params: any) => {
            const p = params.data.raw;
            const realY = Number(params.data.realY || 0);
            const pVisits = params.data.periodVisits ?? p.visits;
            const pClues = params.data.periodClues ?? p.lead_n;
            const rev = Number(params.data.gridRev || 0);
            const gr = Number(params.data.growthRate || 0);
            const rw = Number(params.data.estReward || 0);
            const rwMonth = params.data.estRewardMonth || "";
            const rwStr = rw.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            const revLabel = rev > 0 ? `${rev.toLocaleString()} 元` : "暂无/0 元";
            const grLabel = `${gr >= 0 ? "+" : ""}${gr}%`;
            return `<b>${p.name}</b> (${p.branch})<br/>象限：<b>${p.quadrant_label || "-"}</b> · 六边形面积：<b>${p.radar_area_pct ?? "-"}%</b><br/>综合评分：<b>${p.total}</b> (${p.grade?.g}级 · 结果权重42%)<br/>X(走访+线索): ${params.value[0]} · Y(政企积分): <b>${realY.toLocaleString()}</b><br/>${currentQuadrantColorLabel.value}：<b>${isGrowthMode ? grLabel : revLabel}</b>（增长率 ${grLabel} / 当月 ${revLabel}）<br/>周赛预估绩效奖励${rwMonth ? `（${rwMonth}）` : ""}：<b>${rwStr} 元</b><br/>口径内走访 ${pVisits} 次 · 线索 ${pClues} 条 · 合同 ${p.contract_n} 笔`;
          },
        },
        grid: { top: 36, right: 64, bottom: 48, left: 68 },
        dataZoom: [
          { type: "inside", xAxisIndex: 0, filterMode: "none" },
          { type: "inside", yAxisIndex: 0, filterMode: "none" },
        ],
        xAxis: {
          name: "走访勤奋 + 线索活跃度 (X)",
          nameLocation: "middle",
          nameGap: 26,
          nameTextStyle: { color: "#475569", fontWeight: 600 },
          min: 0,
          max: 100,
          axisLabel: {
            color: "#475569",
            formatter: (val: number) => (val === 50 ? "中位" : String(val)),
          },
          splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
        },
        yAxis: {
          name: "政企积分 (Y · 平方根展开)",
          nameTextStyle: { color: "#475569", fontWeight: 600 },
          min: 0,
          max: yMaxPlot,
          axisLabel: {
            color: "#475569",
            formatter: (val: number) => Math.round(val * val).toLocaleString(),
          },
          splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
        },
        series: [
          {
            type: "scatter",
            data: pts,
            label: {
              show: true,
              position: "top",
              distance: 5,
              formatter: (params: any) => params.data?.displayLabel || params.name,
              color: "#0f172a",
              fontSize: 12.5,
              fontWeight: 600,
              backgroundColor: "rgba(255, 255, 255, 0.86)",
              borderRadius: 4,
              padding: [2, 4],
            },
            labelLayout: {
              hideOverlap: true,
            },
            emphasis: {
              scale: 1.25,
              label: {
                show: true,
                fontWeight: 700,
                backgroundColor: "#ffffff",
                borderColor: "#cbd5e1",
                borderWidth: 1,
              },
            },
          markArea: {
            silent: true,
            data: [
              [
                { xAxis: 50, yAxis: yMidPlot, itemStyle: { color: "rgba(22, 163, 74, 0.06)" }, name: "双高标杆区" },
                { xAxis: 100, yAxis: yMaxPlot },
              ],
              [
                { xAxis: 0, yAxis: yMidPlot, itemStyle: { color: "rgba(37, 99, 235, 0.05)" }, name: "存量大单区" },
                { xAxis: 50, yAxis: yMaxPlot },
              ],
              [
                { xAxis: 50, yAxis: 0, itemStyle: { color: "rgba(217, 119, 6, 0.05)" }, name: "勤跑待转化" },
                { xAxis: 100, yAxis: yMidPlot },
              ],
              [
                { xAxis: 0, yAxis: 0, itemStyle: { color: "rgba(220, 38, 38, 0.05)" }, name: "双低预警区" },
                { xAxis: 50, yAxis: yMidPlot },
              ],
            ],
            label: { show: true, position: "inside", color: "#94a3b8", fontSize: 12, fontWeight: 600 },
          },
            markLine: {
              silent: true,
              symbol: "none",
              lineStyle: { color: "#64748b", type: "dashed", width: 1.5 },
              data: [
                { xAxis: 50, label: { formatter: "50" } },
                { yAxis: yMidPlot, label: { formatter: `中位 ${yMid.toLocaleString()}` } },
              ],
            },
          },
        ],
      },
      { replaceMerge: ["series"] },
    );
    quadrantChart.off("click");
    quadrantChart.on("click", (params: any) => {
      if (params.data?.raw) openPersonModal(params.data.raw);
    });
  }

}

const monthRows = computed(() => {
  const mt: any[] = group.value.monthly_trend || [];
  return mt.map((m) => {
    const amount = Number(m.contract_amount || 0) / 10000;
    return {
      month: m.month,
      visits: Number(m.visits || 0),
      clues: Number(m.clues ?? m.leads ?? 0),
      contracts: Number(m.contracts || 0),
      amount: amount.toFixed(1),
      points: m.points !== null && m.points !== undefined ? Math.round(Number(m.points)).toLocaleString() : "0",
    };
  });
});

function renderRadarInto(
  el: HTMLElement | undefined,
  existing: echarts.ECharts | null,
  indicators: string[],
  scores: number[],
  name: string,
  color = "#2563eb",
): echarts.ECharts | null {
  if (!el) return existing;
  existing?.dispose();
  const chart = echarts.init(el);
  chart.setOption({
    backgroundColor: "transparent",
    radar: {
      indicator: indicators.map((n) => ({ name: n, max: 100 })),
      radius: "65%",
      axisName: { color: "#334155", fontSize: 12 },
      splitArea: { areaStyle: { color: ["#f8fafc", "#f1f5f9"] } },
    },
    series: [
      {
        type: "radar",
        data: [
          {
            value: scores,
            name,
            areaStyle: { color: color === "#10b981" ? "rgba(16, 185, 129, 0.25)" : "rgba(37, 99, 235, 0.25)" },
            lineStyle: { color, width: 2 },
            itemStyle: { color },
          },
        ],
      },
    ],
  });
  return chart;
}

async function openPersonModal(p: any) {
  activePerson.value = p;
  await nextTick();
  await nextTick();
  modalRadarChart = renderRadarInto(modalRadarRef.value, modalRadarChart, dimNames, p.scores || [0, 0, 0, 0, 0, 0], p.name);
}

async function openSubPortraitModal(type: "cp" | "branch", item: any) {
  activeSubPortrait.value = { type, item };
  await nextTick();
  await nextTick();
  const dims = type === "cp" ? cpDimNames : branchDimNames;
  const scores = item.scores || dims.map(() => 0);
  const name = type === "cp" ? item.name : item.branch;
  const color = type === "cp" ? "#2563eb" : "#10b981";
  subModalRadarChart = renderRadarInto(subModalRadarRef.value, subModalRadarChart, dims, scores, name, color);
}

function renderHeatmap() {
  if (!leafletMapRef.value) return;
  if (!qtMap) {
    qtMap = L.map(leafletMapRef.value, {
      center: [30.285, 120.47],
      zoom: 12,
      minZoom: 11,
      maxZoom: 17,
      zoomControl: true,
    });
    L.tileLayer(
      "https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}",
      {
        subdomains: ["1", "2", "3", "4"],
        maxZoom: 18,
        attribution: "高德地图 · 钱塘区",
      },
    ).addTo(qtMap);
    heatLayerGroup = L.layerGroup().addTo(qtMap);
    qtMap.on("zoomend", applyHeatZoomScale);
  }

  if (!heatLayerGroup) return;
  heatLayerGroup.clearLayers();
  heatCircles = [];

  const points: any[] = group.value.qiantang_map_points || [];
  const mode = heatmapMode.value;
  const streetKw = heatmapStreetFilter.value;
  const mgrKw = heatmapManagerFilter.value;
  const monthKw = heatmapMonthFilter.value;
  const dateRange = heatmapDateRange.value;
  const textKw = heatmapKeyword.value.toLowerCase();

  const filteredPoints = points.filter((pt) => {
    if (!pt.lat || !pt.lng) return false;
    if (Number(pt[mode] || 0) <= 0) return false;
    if (streetKw && pt.street !== streetKw) return false;
    if (mgrKw) {
      const hitMgrArr = Array.isArray(pt.managers) && pt.managers.includes(mgrKw);
      const hitLog = Array.isArray(pt.visit_logs) && pt.visit_logs.some((l: string) => l.includes(mgrKw));
      if (!hitMgrArr && !hitLog) return false;
    }
    if (monthKw) {
      const hitMonthArr = Array.isArray(pt.months) && pt.months.includes(monthKw);
      const hitLogMonth = Array.isArray(pt.visit_logs) && pt.visit_logs.some((l: string) => l.startsWith(monthKw));
      if (!hitMonthArr && !hitLogMonth) return false;
    }
    if (dateRange && dateRange.length === 2) {
      const [dStart, dEnd] = dateRange;
      const pMin = String(pt.min_date || "0000-00-00");
      const pMax = String(pt.max_date || "9999-12-31");
      if (pMax < dStart || pMin > dEnd) return false;
    }
    if (textKw) {
      const hitName = (pt.name || "").toLowerCase().includes(textKw);
      const hitAddr = (pt.address || "").toLowerCase().includes(textKw);
      if (!hitName && !hitAddr) return false;
    }
    return true;
  });

  heatmapVisibleCount.value = filteredPoints.length;
  heatmapVisibleVisits.value = filteredPoints.reduce((s, p) => s + Number(p.visits || 0), 0);
  const maxVal = Math.max(...filteredPoints.map((p) => Number(p[mode] || 0)), 1);
  const logMax = Math.log1p(maxVal);

  for (const pt of filteredPoints) {
    const val = Number(pt[mode] || 0);
    // 使用对数分级，避免极个别超大值把其他正常点位全部压成绿色
    const ratio = logMax > 0 ? Math.log1p(val) / logMax : 0;
    let color = "#10b981";
    if (mode === "clues") {
      color = ratio > 0.72 ? "#dc2626" : ratio > 0.45 ? "#f97316" : "#f59e0b";
    } else if (mode === "contract_amount") {
      color = ratio > 0.7 ? "#9333ea" : ratio > 0.4 ? "#ec4899" : "#f43f5e";
    } else if (mode === "visits") {
      color = ratio > 0.75 ? "#1d4ed8" : ratio > 0.45 ? "#0284c7" : "#06b6d4";
    } else {
      color = ratio > 0.72 ? "#ef4444" : ratio > 0.48 ? "#f59e0b" : ratio > 0.25 ? "#3b82f6" : "#10b981";
    }
    // 1.1 热力图圆圈调小（基准 3.5px ~ 7.5px），放大地图时进一步缩小避免堆叠
    const radius = Math.max(3.5, Math.min(7.5, 3.5 + ratio * 4));

    const contractWan = (Number(pt.contract_amount || 0) / 10000).toFixed(1);
    const logsHtml = (pt.visit_logs || [])
      .slice(0, 3)
      .map((l: string) => `<div style="font-size:11px;color:#475569;">• ${l}</div>`)
      .join("");
    const btnId = `cust-detail-btn-${markerSeq++}`;
    const popupHtml = `<div style="min-width:200px;">
        <div style="font-weight:700;font-size:13px;margin-bottom:4px;">${pt.name}</div>
        <div style="font-size:11px;color:#64748b;margin-bottom:6px;">${pt.street || ""} · ${pt.address || ""}</div>
        <div style="font-size:12px;">走访: <b>${pt.visits || 0}</b> · 商机: <b>${pt.clues || 0}</b> · 签约: <b style="color:#16a34a;">${contractWan}万</b></div>
        ${logsHtml ? `<div style="margin-top:6px;border-top:1px solid #e2e8f0;padding-top:4px;">${logsHtml}</div>` : ""}
        <button id="${btnId}" type="button" style="margin-top:8px;width:100%;padding:4px 0;font-size:12px;color:#2563eb;background:#eff6ff;border:1px solid #bfdbfe;border-radius:4px;cursor:pointer;">点击查看企业详情</button>
      </div>`;

    // 透明大热区先铺在下层，扩大点击命中范围（小圆点很难点中）
    const halo = L.circleMarker([pt.lat, pt.lng], {
      radius: radius + 6,
      stroke: false,
      fillColor: "#000000",
      fillOpacity: 0.001,
      interactive: true,
    })
      .bindPopup(popupHtml)
      .on("popupopen", () => bindDetailButton(btnId, pt.name))
      .addTo(heatLayerGroup);

    const dot = L.circleMarker([pt.lat, pt.lng], {
      radius,
      fillColor: color,
      color: "#ffffff",
      weight: 1,
      opacity: 0.95,
      fillOpacity: 0.82,
    })
      .bindPopup(popupHtml)
      .on("popupopen", () => bindDetailButton(btnId, pt.name))
      .addTo(heatLayerGroup);

    heatCircles.push({ dot, halo, r: radius });
  }
  applyHeatZoomScale();
}

/** 弹窗内「查看企业详情」按钮绑定 */
function bindDetailButton(btnId: string, name: string) {
  const btn = document.getElementById(btnId);
  if (btn) btn.onclick = () => openCustomerDetail(name);
}

function switchHeatmapMode(mode: "heat_score" | "visits" | "clues" | "contract_amount") {
  heatmapMode.value = mode;
  renderHeatmap();
}

function handleHeatmapFilterChange() {
  renderHeatmap();
  if (heatmapStreetFilter.value) {
    focusStreetOnMap(heatmapStreetFilter.value);
  }
}

function resetHeatmapFilter() {
  heatmapStreetFilter.value = "";
  heatmapManagerFilter.value = "";
  heatmapMonthFilter.value = "";
  heatmapDateRange.value = null;
  heatmapKeyword.value = "";
  renderHeatmap();
  if (qtMap) {
    qtMap.setView([30.285, 120.47], 12);
  }
}

function focusStreetOnMap(streetName: string) {
  if (!qtMap) return;
  const pts = (group.value.qiantang_map_points || []).filter((p: any) => p.street === streetName && p.lat && p.lng);
  if (pts.length > 0) {
    const bounds = L.latLngBounds(pts.map((p: any) => [p.lat, p.lng] as [number, number]));
    qtMap.fitBounds(bounds, { padding: [30, 30], maxZoom: 14 });
  }
}

let chartsRendered = false;
let mapObserver: IntersectionObserver | null = null;

/** 首屏懒加载：图表用空闲置渲染，地图等滚动到可视区再初始化 */
function scheduleHeavyRender() {
  const idle: any =
    (window as any).requestIdleCallback || ((cb: any) => setTimeout(cb, 80));
  idle(() => {
    if (!chartsRendered) {
      chartsRendered = true;
      renderCharts();
    }
    observeMapSection();
  });
}

function observeMapSection() {
  const el = leafletMapRef.value;
  if (!el || qtMap) return;
  if (typeof IntersectionObserver === "undefined") {
    renderHeatmap();
    return;
  }
  mapObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        renderHeatmap();
        mapObserver?.disconnect();
        mapObserver = null;
      }
    },
    { rootMargin: "240px" },
  );
  mapObserver.observe(el);
}

async function loadPortraitData() {
  loading.value = true;
  loadError.value = "";
  try {
    const res = await ManagerAPI.getWechatRpaPortrait();
    rawPeople.value = res?.people || [];
    group.value = res?.group || {};
    // 初始化客户级分月收入对比月份（默认取最近两个月）
    const revAvail = group.value.rev_available_months || [];
    if (revAvail.length >= 2 && !customerRevStartMonth.value) {
      customerRevStartMonth.value = revAvail[revAvail.length - 2];
      customerRevEndMonth.value = revAvail[revAvail.length - 1];
    }
    await nextTick();
    scheduleHeavyRender();
    applyRouteDrillQuery();
    // 包区网格分析独立接口，异步加载不阻塞主画像
    loadGridAnalysis();
    AolongAiAPI.getCpEvaluations()
      .then((list: any[]) => {
        cpEvaluations.value = list || [];
      })
      .catch(() => {});
  } catch (err: any) {
    loadError.value = err?.message || "请求超时或认证已失效，请刷新页面或重新登录";
  } finally {
    loading.value = false;
  }
}

function applyRouteDrillQuery() {
  if (!show("portrait")) return;
  const mgr = typeof route.query.manager === "string" ? route.query.manager.trim() : "";
  const cust = typeof route.query.customer === "string" ? route.query.customer.trim() : "";
  if (mgr && rawPeople.value.length) {
    const hit = rawPeople.value.find((p) => p.name === mgr);
    if (hit) openPersonModal(hit);
  } else if (cust) {
    void openCustomerDetail(cust);
  }
}

watch(
  () => [route.query.manager, route.query.customer],
  () => {
    if (rawPeople.value.length) applyRouteDrillQuery();
  },
);

async function loadGridAnalysis(start?: string, end?: string) {
  try {
    const g: any = await ProfileAPI.getGridAnalysis(start, end);
    gridData.value = g;
    // 首次加载时默认对比区间取接口返回的 months（最近两个月）
    if (!gridStartMonth.value && g?.months?.length >= 2) {
      gridStartMonth.value = g.months[0];
      gridEndMonth.value = g.months[g.months.length - 1];
    }
    await nextTick();
    renderCharts();
  } catch {
    /* 网格分析加载失败不阻塞主画像 */
  }
}

function reloadGridAnalysis() {
  loadGridAnalysis(gridStartMonth.value, gridEndMonth.value);
}

onMounted(() => {
  void loadPortraitData();
});

onBeforeUnmount(() => {
  mapObserver?.disconnect();
  mapObserver = null;
  quadrantChart?.dispose();
  modalRadarChart?.dispose();
  subModalRadarChart?.dispose();
  qtMap?.remove();
});
</script>

<style scoped>
#tab-profile {
  padding: 20px;
  background: #f5f7fa;
  min-height: calc(100vh - 84px);
  color: #1e293b;
}

.profile-hero {
  background: linear-gradient(135deg, #1e40af 0%, #2563eb 60%, #3b82f6 100%);
  border-radius: 16px;
  padding: 26px 32px;
  margin-bottom: 20px;
  box-shadow: 0 8px 24px rgba(37, 99, 235, 0.18);
}

.profile-hero .tagline {
  font-size: 11.5px;
  letter-spacing: 3px;
  color: #bfdbfe;
  font-weight: 600;
  margin-bottom: 8px;
}

.profile-hero h1 {
  font-size: 24px;
  font-weight: 700;
  color: #ffffff;
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
}

.hero-badge {
  font-size: 12px;
  font-weight: normal;
  background: rgba(255, 255, 255, 0.18);
  border: 1px solid rgba(255, 255, 255, 0.45);
  border-radius: 6px;
  padding: 2px 10px;
  color: #ffffff;
}

.profile-hero .meta {
  margin-top: 12px;
  font-size: 13px;
  color: #e2e8f0;
  display: flex;
  gap: 20px;
  flex-wrap: wrap;
}

.profile-hero .meta b {
  color: #ffffff;
}

.profile-kpis {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px;
  margin-bottom: 24px;
}

.profile-kpi-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 16px 14px 12px;
  text-align: center;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
}

.profile-kpi-card.hl {
  background: linear-gradient(145deg, #eff6ff, #ffffff);
  border-color: #bfdbfe;
}

.profile-kpi-card .v {
  font-size: 24px;
  font-weight: 700;
  color: #2563eb;
}

.profile-kpi-card .v small {
  font-size: 12px;
  color: #64748b;
  margin-left: 2px;
}

.profile-kpi-card .k {
  font-size: 12px;
  color: #64748b;
  margin-top: 4px;
}

.profile-sec-head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin: 28px 0 6px;
}

.profile-sec-no {
  font-size: 12px;
  font-weight: 700;
  color: #fff;
  background: #2563eb;
  border-radius: 5px;
  padding: 2px 8px;
}

.profile-sec-head h2 {
  font-size: 18px;
  font-weight: 700;
  color: #0f172a;
  margin: 0;
}

.profile-sec-sub {
  font-size: 12.5px;
  color: #64748b;
  margin-bottom: 14px;
}

.profile-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.profile-panel {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 18px 20px;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
}

.profile-panel h3 {
  font-size: 15px;
  font-weight: 600;
  color: #0f172a;
  margin: 0 0 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.profile-panel h3 .hint {
  font-size: 12px;
  font-weight: 400;
  color: #64748b;
}

.funnel-step {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 10px 14px;
  margin-bottom: 10px;
}

.funnel-step-bar {
  height: 8px;
  border-radius: 4px;
  background: #e2e8f0;
  overflow: hidden;
}

.funnel-step-bar > i {
  display: block;
  height: 100%;
  border-radius: 4px;
}

.profile-bars {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  height: 150px;
  padding-top: 18px;
}

.profile-bars .b {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  height: 100%;
  justify-content: flex-end;
}

.profile-bars .b .col {
  width: 100%;
  max-width: 28px;
  background: linear-gradient(180deg, #60a5fa, #2563eb);
  border-radius: 4px 4px 0 0;
  position: relative;
}

.profile-bars .b .col span {
  position: absolute;
  top: -18px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 10px;
  color: #2563eb;
  font-weight: 600;
}

.profile-bars .b .n {
  font-size: 11px;
  color: #64748b;
}

.profile-bars .b.peak .col {
  background: linear-gradient(180deg, #34d399, #16a34a);
}

.profile-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.profile-table th {
  background: #f1f5f9;
  color: #334155;
  padding: 10px 12px;
  text-align: left;
  font-weight: 600;
}

.profile-table td {
  padding: 9px 12px;
  border-bottom: 1px solid #f1f5f9;
  color: #334155;
}

/* 左表周次行：可点击，选中高亮 */
.week-row {
  cursor: pointer;
  transition: background 0.15s ease;
}
.week-row:hover {
  background: #eff6ff;
}
.week-row-active {
  background: #dbeafe;
}
.week-row-active td {
  font-weight: 600;
}

.profile-table .minibar {
  height: 6px;
  border-radius: 3px;
  background: #e2e8f0;
  overflow: hidden;
}

/* 客户收入明细表：固定列宽百分比，全部列装进一屏，无空白、无横向滚动 */
.customer-rev-table {
  table-layout: fixed;
  font-size: 12.5px;
}
.customer-rev-table th,
.customer-rev-table td {
  padding-left: 6px;
  padding-right: 6px;
  overflow: hidden;
}

.profile-table .minibar i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #60a5fa, #2563eb);
}

.profile-styles-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.profile-style-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 16px 18px;
  border-top: 4px solid #2563eb;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
}
.profile-style-card.s1 { border-top-color: #2563eb; }
.profile-style-card.s2 { border-top-color: #16a34a; }
.profile-style-card.s3 { border-top-color: #d97706; }
.profile-style-card.s4 { border-top-color: #7c3aed; }
.profile-style-card.s5 { border-top-color: #0891b2; }

.profile-style-card h4 { margin: 0 0 4px; font-size: 15px; color: #0f172a; }
.profile-style-card .cnt { font-size: 12px; color: #64748b; margin-bottom: 6px; }
.profile-style-card p { font-size: 12px; color: #475569; margin-bottom: 10px; line-height: 1.5; }

.profile-names-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.profile-names-wrap span {
  background: #eff6ff;
  color: #1d4ed8;
  border-radius: 12px;
  padding: 2px 10px;
  font-size: 12px;
}

.venn-wrap {
  display: flex;
  justify-content: center;
  padding: 12px 0 4px;
}
.venn-svg {
  width: 100%;
  max-width: 720px;
  height: auto;
}
.venn-legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px 20px;
  padding: 8px 12px 14px;
}
.venn-legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #334155;
}
.venn-legend-item i {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 3px;
}

.profile-filterbar {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 12px 18px;
  display: flex;
  gap: 14px;
  align-items: center;
  flex-wrap: wrap;
  margin-bottom: 20px;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
}

.profile-filterbar select,
.profile-filterbar input {
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  color: #1e293b;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 13px;
}

.profile-filterbar .count {
  margin-left: auto;
  font-size: 13px;
  color: #64748b;
}

.profile-filterbar .count b {
  color: #2563eb;
}

.profile-wall {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.profile-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
}

.profile-card:hover {
  transform: translateY(-3px);
  border-color: #60a5fa;
  box-shadow: 0 8px 20px rgba(37, 99, 235, 0.1);
}

.profile-card .head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.profile-avatar {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: linear-gradient(135deg, #2563eb, #60a5fa);
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.profile-card .nm { font-size: 16px; font-weight: 700; color: #0f172a; }
.profile-card .br { font-size: 12px; color: #64748b; }
.profile-score-badge { margin-left: auto; display: flex; align-items: center; gap: 8px; }
.profile-score-badge .sv { font-size: 20px; font-weight: 800; color: #2563eb; }

.profile-grade {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 800;
}
.profile-grade.gA { background: #fef3c7; color: #d97706; border: 2px solid #f59e0b; }
.profile-grade.gB { background: #dbeafe; color: #2563eb; border: 2px solid #3b82f6; }
.profile-grade.gC { background: #f1f5f9; color: #64748b; border: 2px solid #94a3b8; }
.profile-grade.gD { background: #fee2e2; color: #dc2626; border: 2px solid #ef4444; }

.profile-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.profile-chip {
  font-size: 11.5px;
  border-radius: 12px;
  padding: 2px 9px;
  background: #eff6ff;
  color: #2563eb;
}
.profile-chip.hot { background: #fef3c7; color: #d97706; }
.profile-chip.good { background: #dcfce7; color: #16a34a; }
.profile-chip.clickable, .name-chip { cursor: pointer; }
.profile-chip.clickable:hover, .name-chip:hover { background: #dbeafe; color: #1d4ed8; }

.profile-numbers {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 4px;
  background: #f8fafc;
  border: 1px solid #f1f5f9;
  border-radius: 10px;
  padding: 8px 6px;
}
.profile-numbers .n { text-align: center; }
.profile-numbers .n b { display: block; font-size: 14px; color: #2563eb; }
.profile-numbers .n i { font-style: normal; font-size: 10px; color: #64748b; }

.profile-dims { display: grid; grid-template-columns: repeat(2, 1fr); gap: 4px 16px; }
.profile-dim .dl { display: flex; align-items: center; gap: 6px; font-size: 11px; color: #64748b; }
.profile-dim .dl .dn { width: 48px; flex-shrink: 0; }
.profile-dim .dl .db { flex: 1; height: 5px; background: #e2e8f0; border-radius: 3px; overflow: hidden; }
.profile-dim .dl .db i { display: block; height: 100%; background: linear-gradient(90deg, #60a5fa, #2563eb); }
.profile-dim .dl .dv { width: 24px; text-align: right; color: #2563eb; font-weight: 600; }

.profile-comment {
  font-size: 12px;
  color: #334155;
  background: #eff6ff;
  border-left: 3px solid #2563eb;
  border-radius: 0 8px 8px 0;
  padding: 8px 10px;
  line-height: 1.55;
}

.profile-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(4px);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s;
}
.profile-modal-overlay.active { opacity: 1; pointer-events: auto; }
.profile-modal-content {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  width: 90%;
  max-width: 860px;
  overflow: hidden;
  box-shadow: 0 20px 50px rgba(15, 23, 42, 0.25);
}
.profile-modal-header {
  padding: 16px 22px;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.profile-modal-header h3 { margin: 0; font-size: 16px; color: #0f172a; }
.profile-modal-close { background: transparent; border: none; color: #64748b; font-size: 18px; cursor: pointer; }
.profile-modal-body { padding: 22px; }

.hm-mode-btn {
  padding: 4px 12px;
  font-size: 12px;
  color: #475569;
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.2s;
}
.hm-mode-btn:hover {
  border-color: #3b82f6;
  color: #2563eb;
}
.hm-mode-btn.active {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
  font-weight: 600;
}

.profile-chip.shared { background: #f1f5f9; color: #64748b; }
.profile-chip.mapped { background: #f3e8ff; color: #7c3aed; }

.grid-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin: 4px 0 12px;
}
.grid-tabs { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.grid-tabs-divider {
  width: 1px;
  height: 16px;
  margin: 0 2px;
  background: #e2e8f0;
}
.th-sort { cursor: pointer; user-select: none; white-space: nowrap; }
.th-sort:hover { color: #2563eb; }
.th-sort i { font-style: normal; font-size: 10px; color: #94a3b8; }
.th-sort:hover i { color: #2563eb; }
.grid-filters { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.grid-count {
  font-size: 12.5px;
  color: #64748b;
  white-space: nowrap;
}
.grid-select,
.grid-search {
  background: #ffffff;
  color: #334155;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  padding: 6px 10px;
  font-size: 12.5px;
}
.grid-search { width: 280px; }
.grid-table-wrap {
  overflow: auto;
  max-height: 520px;
  border: 1px solid #f1f5f9;
  border-radius: 8px;
}
.grid-table-wrap thead th { position: sticky; top: 0; z-index: 3; }
.grid-table-wrap td .profile-chip { margin: 1px 3px 1px 0; }
.grid-table-wrap .empty-cell {
  text-align: center;
  color: #94a3b8;
  padding: 22px !important;
}

@media (max-width: 1200px) {
  .profile-kpis { grid-template-columns: repeat(4, 1fr); }
  .profile-wall, .profile-styles-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 768px) {
  .profile-kpis { grid-template-columns: repeat(2, 1fr); }
  .profile-grid-2, .profile-wall, .profile-styles-grid { grid-template-columns: 1fr; }
}

/* 包区网格月份筛选下拉 */
.grid-month-filter {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #64748b;
}
.grid-month-filter select {
  padding: 3px 8px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #fff;
  color: #334155;
  font-size: 12px;
  cursor: pointer;
}
.grid-month-filter select:hover,
.grid-month-filter select:focus {
  border-color: #3b82f6;
  outline: none;
}
</style>
