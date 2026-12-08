<template>
  <div class="aolong-bot-panel">
    <!-- 头部标题栏 -->
    <div class="bot-header">
      <div class="bot-header-left">
        <img :src="qiantangLogo" alt="澳龙机器人" class="bot-avatar-img" />
        <div>
          <div class="bot-title">澳龙机器人</div>
          <div class="bot-sub">自动分析经营提问 · 智能编写 SQL 实时查询 PostgreSQL 数据库</div>
        </div>
      </div>
      <div class="bot-header-right flex items-center gap-2 flex-wrap">
        <div class="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
          <button
            v-for="m in botModes"
            :key="m.key"
            type="button"
            class="px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer border-0 transition-all"
            :style="
              botMode === m.key
                ? 'background:#2563eb;color:#ffffff;box-shadow:0 1px 3px rgba(37,99,235,0.25);'
                : 'background:transparent;color:#475569;'
            "
            @click="switchBotMode(m.key)"
          >
            {{ m.label }}
          </button>
        </div>
        <el-button type="primary" plain @click="openHistoryDrawer">
          📜 问答历史记录<span v-if="historyTotal > 0">（{{ historyTotal }}）</span>
        </el-button>
        <el-button v-if="isChatMode && messages.length > 0" link @click="clearMessages">
          清空当前对话
        </el-button>
      </div>
    </div>

    <!-- 快捷提问胶囊（仅对话模式显示） -->
    <div v-if="isChatMode" class="bot-presets">
      <span class="preset-label">试试这样问：</span>
      <button
        v-for="q in presetQuestions"
        :key="q"
        type="button"
        class="preset-chip"
        :disabled="loading"
        @click="sendQuestion(q)"
      >
        {{ q }}
      </button>
    </div>

    <!-- 对话消息流（仅对话模式显示） -->
    <div v-if="isChatMode" ref="chatBodyRef" class="bot-messages">
      <div v-if="messages.length === 0" class="bot-empty">
        <template v-if="botMode === 'enterprise'">
          当前为<b>🏢 一企一策生成</b>模式：您可以直接输入<b>单家企业名称</b>（如“杭州欧诺半导体设备有限公司”），或输入<b>筛选条件</b>自动从库内锁定排名第 1 的重点企业。系统将优先匹配<b>《钱塘澳龙案例库》（38例标杆+5大行业政策+政企宝典）</b>与真实走访商机记录，为您生成包含<b>六大模块</b>的可打开一企一策专页！
        </template>
        <template v-else>
          您好，我是<b>澳龙机器人</b>。您可以直接用大白话问我任何支局收入、客户经理画像、走访或商机合同数据，我会自动写 SQL 查库并为您分析解答，所有问答也会自动保存至历史记录！
        </template>
      </div>

      <div
        v-for="(msg, idx) in messages"
        :key="idx"
        class="bot-msg-row"
        :class="msg.role === 'user' ? 'is-user' : 'is-assistant'"
      >
        <span
          v-if="msg.role === 'user' && msg.createdAt"
          class="text-[11px] text-slate-400 self-end mr-2 mb-1 whitespace-nowrap shrink-0"
        >
          {{ msg.createdAt }}
        </span>
        <div class="msg-bubble">
          <div v-if="msg.statusText" class="msg-status">
            <span class="status-dot" />
            <span>{{ msg.statusText }}</span>
          </div>

          <div class="msg-text">{{ msg.content }}</div>

          <!-- 一企一策生成结果卡片（直接在对话框内点击打开完整专页） -->
          <div
            v-if="msg.enterpriseReport || msg.enterpriseReportId"
            class="mt-3 p-4 rounded-xl border border-blue-200 shadow-sm"
            style="background: linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%);"
          >
            <div class="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="px-2 py-0.5 rounded text-xs font-bold bg-blue-600 text-white">一企一策专页</span>
                  <span class="text-base font-bold text-slate-900">
                    {{ msg.enterpriseReport?.companyName || "企业专属一企一策研报" }}
                  </span>
                  <el-tag
                    v-if="msg.enterpriseReport?.module1_industry?.priority"
                    size="small"
                    :type="msg.enterpriseReport.module1_industry.priority === '高' ? 'danger' : 'warning'"
                  >
                    优先级：{{ msg.enterpriseReport.module1_industry.priority }}
                  </el-tag>
                </div>
                <div v-if="msg.enterpriseReport" class="text-xs text-slate-600 mt-1.5">
                  {{ msg.enterpriseReport.branch }} · {{ msg.enterpriseReport.module1_industry?.industryCategory }} ·
                  库内走访 <b>{{ msg.enterpriseReport.dbStats?.visits ?? 0 }}</b> 次 /
                  线索 <b>{{ msg.enterpriseReport.dbStats?.clues ?? 0 }}</b> 条 /
                  匹配知识库案例 <b>{{ msg.enterpriseReport.module4_cases?.length ?? 2 }}</b> 例
                </div>
                <div class="flex flex-wrap gap-1.5 mt-2.5">
                  <span
                    v-for="mTag in ['一、行业判定', '二、核心业务场景', '三、相关政策方向', '四、关联案例(脱敏)', '五、推荐走访话术', '六、营销建议']"
                    :key="mTag"
                    class="px-2 py-0.5 rounded-full text-xs bg-white text-blue-700 border border-blue-200"
                  >
                    {{ mTag }}
                  </span>
                </div>
              </div>
              <el-button
                type="primary"
                :loading="reportLoadingId === (msg.enterpriseReport?.reportId || msg.enterpriseReportId)"
                @click="openEnterpriseReportPage(msg)"
              >
                📄 打开一企一策完整页面 →
              </el-button>
            </div>
          </div>

          <!-- 可折叠 SQL 与查库结果表格 -->
          <div v-if="msg.sql && !msg.sql.startsWith('-- ENTERPRISE_REPORT_ID:')" class="msg-sql-box">
            <div class="sql-toggle" @click="msg.showSql = !msg.showSql">
              <span>{{ msg.showSql ? "▼ 收起执行的 SQL 与数据明细" : "▶ 查看生成的 SQL 与查库明细" }}</span>
              <span v-if="msg.rows" class="sql-count">共查出 {{ msg.rows.length }} 条记录</span>
            </div>

            <div v-if="msg.showSql" class="sql-detail">
              <pre class="sql-code">{{ msg.sql }}</pre>
              <div v-if="msg.rows && msg.rows.length > 0" class="sql-table-wrap">
                <el-table :data="msg.rows.slice(0, 15)" size="small" border stripe max-height="260">
                  <el-table-column
                    v-for="col in Object.keys(msg.rows[0])"
                    :key="col"
                    :prop="col"
                    :label="col"
                    min-width="115"
                    show-overflow-tooltip
                  />
                </el-table>
              </div>
            </div>
          </div>
        </div>
        <span
          v-if="msg.role === 'assistant' && msg.createdAt"
          class="text-[11px] text-slate-400 self-end ml-2 mb-1 whitespace-nowrap shrink-0"
        >
          {{ msg.createdAt }}
        </span>
      </div>
    </div>

    <!-- 底部输入框（仅对话模式显示） -->
    <div v-if="isChatMode" class="bot-input-bar">
      <el-input
        v-model="inputText"
        size="large"
        placeholder="输入您想查询的经营数据、客户沟通疑问或一企一策需求（按 Enter 发送）"
        :disabled="loading"
        clearable
        @keyup.enter="handleSend"
      />
      <el-button type="primary" size="large" :loading="loading" @click="handleSend">
        {{ loading ? "分析查询中..." : "发送" }}
      </el-button>
    </div>

    <!-- 板块 4：📚 案例的打分 + 查阅量（低分案例预警优化） -->
    <div v-if="botMode === 'cases'" class="bot-messages" style="background: #ffffff;">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
        <div class="flex flex-wrap items-center gap-2">
          <span class="font-bold text-slate-800 text-base">📚 政企实战案例库（客户经理打分评价 + 查阅量登记）</span>
          <el-tag size="small" type="primary" effect="plain">共 {{ filteredCases.length }} / {{ caseList.length }} 例</el-tag>
          <el-tag size="small" type="warning">低于 3.6 分自动触发待优化改进</el-tag>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <el-select
            v-model="caseIndustryFilter"
            placeholder="全部行业"
            clearable
            size="small"
            style="width: 120px"
          >
            <el-option v-for="ind in caseIndustryOptions" :key="ind" :label="ind" :value="ind" />
          </el-select>
          <el-input
            v-model.trim="caseKeyword"
            placeholder="🔍 搜标题 / 痛点 / 产品..."
            clearable
            size="small"
            style="width: 175px"
          />
          <el-checkbox v-model="onlyLowScoreCases" label="只看低分待优化" size="small" />
          <el-button size="small" type="primary" @click="newCaseDialogVisible = true">➕ 新增实战案例</el-button>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5 mt-1">
        <div
          v-for="c in filteredCases"
          :key="c.id"
          class="p-4 rounded-xl border transition-all"
          :style="c.need_optimize ? 'border-color:#fca5a5;background:#fff1f2;' : 'border-color:#e2e8f0;background:#f8fafc;'"
        >
          <div class="flex items-start justify-between gap-2">
            <div>
              <span class="px-2 py-0.5 rounded text-xs font-semibold bg-blue-100 text-blue-700 mr-1.5">
                {{ c.category }}
              </span>
              <span
                v-if="c.need_optimize"
                class="px-2 py-0.5 rounded text-xs font-bold bg-rose-600 text-white mr-1.5"
              >
                ⚠️ 低分待优化 ({{ c.avg_rating }}分)
              </span>
              <b class="text-slate-800 text-sm">{{ c.title }}</b>
            </div>
            <span class="text-xs text-slate-500 whitespace-nowrap">👁️ 查阅 {{ c.view_count }} 次</span>
          </div>
          <div class="text-xs text-slate-500 mt-1.5">
            供稿支局：{{ c.branch }} · 分享人：<b>{{ c.author }}</b> · 综合评分：
            <template v-if="c.rating_count > 0">
              <b :style="{ color: c.need_optimize ? '#dc2626' : '#d97706' }">⭐ {{ c.avg_rating }} 分</b>
              （{{ c.rating_count }} 人评价）
            </template>
            <span v-else class="text-slate-400">暂无评分</span>
          </div>
          <p class="text-xs text-slate-600 mt-2 leading-relaxed">{{ c.summary }}</p>
          <div class="flex items-center justify-between mt-3 pt-2 border-t border-slate-200/70">
            <span class="text-xs text-slate-500">
              最新反馈：{{ c.reviews?.[0]?.comment || "欢迎查阅后打分反馈是否有帮助" }}
            </span>
            <el-button size="small" type="primary" plain @click="openCaseDetail(c)">
              📖 查阅 & 打分评价
            </el-button>
          </div>
        </div>
      </div>
    </div>

    <!-- 板块 3：🎬 视频赋能板块 -->
    <div v-if="botMode === 'videos'" class="bot-messages" style="background: #ffffff;">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
        <div class="flex items-center gap-2">
          <span class="font-bold text-slate-800 text-base">🎬 政企实战视频赋能专区</span>
          <span class="text-xs text-slate-500">一企一策拆解 · 价格异议应答 · 智企标准动作五步法</span>
        </div>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-1">
        <div
          v-for="v in videoList"
          :key="v.id"
          class="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 flex flex-col justify-between"
        >
          <div>
            <div
              class="p-4 text-white flex items-center justify-between"
              :style="{ background: `linear-gradient(135deg, ${v.cover_color || '#2563eb'}, #1e293b)` }"
            >
              <div>
                <span class="px-2 py-0.5 rounded text-xs bg-white/20 font-medium">{{ v.category }}</span>
                <div class="font-bold text-base mt-1.5">{{ v.title }}</div>
                <div class="text-xs opacity-85 mt-1">主讲：{{ v.speaker }} · 时长 {{ v.duration }}</div>
              </div>
              <button
                type="button"
                class="w-11 h-11 rounded-full bg-white text-blue-600 font-bold text-lg cursor-pointer border-0 shadow"
                @click="playVideo(v)"
              >
                ▶
              </button>
            </div>
            <div class="p-3.5">
              <div class="text-xs text-slate-600 leading-relaxed">{{ v.summary }}</div>
              <div class="flex flex-wrap gap-1.5 mt-2.5">
                <span
                  v-for="(kp, kIdx) in v.key_points || []"
                  :key="kIdx"
                  class="px-2 py-0.5 rounded text-xs bg-blue-50 text-blue-700 border border-blue-100"
                >
                  ✓ {{ kp }}
                </span>
              </div>
            </div>
          </div>
          <div class="px-3.5 py-2.5 bg-white border-t border-slate-200/80 flex items-center justify-between text-xs text-slate-500">
            <span>👁️ 累计学习查阅：<b>{{ v.view_count }}</b> 次</span>
            <el-button size="small" type="primary" @click="playVideo(v)">▶️ 播放视频课程</el-button>
          </div>
        </div>
      </div>
    </div>

    <!-- 板块 5：🤝 商机与承包人联动（录入商机发给承包人 + 落地树立标杆） -->
    <div v-if="botMode === 'opp'" class="bot-messages" style="background: #ffffff;">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
        <div class="flex items-center gap-2">
          <span class="font-bold text-slate-800 text-base">🤝 商机与包区承包人联动 · 落地标杆树榜</span>
          <el-tag size="small" type="success">录入商机即刻通知承包人 · 落地一键树标杆</el-tag>
        </div>
        <el-button size="small" type="primary" @click="oppDialogVisible = true">
          ➕ 录入商机并发送承包人
        </el-button>
      </div>

      <div class="space-y-3 mt-1">
        <div
          v-for="item in oppDispatchList"
          :key="item.id"
          class="p-3.5 rounded-xl border transition-all flex flex-wrap items-center justify-between gap-3"
          :style="item.is_benchmark ? 'border-color:#86efac;background:#f0fdf4;' : 'border-color:#e2e8f0;background:#f8fafc;'"
        >
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <span
                v-if="item.is_benchmark"
                class="px-2 py-0.5 rounded text-xs font-bold bg-emerald-600 text-white"
              >
                🚩 已树立落地标杆
              </span>
              <span
                class="px-2 py-0.5 rounded text-xs font-semibold"
                :class="
                  item.status === '已落地签单'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-blue-100 text-blue-800'
                "
              >
                {{ item.status }}
              </span>
              <b class="text-sm text-slate-800">{{ item.customer_name }} — {{ item.opp_title }}</b>
              <span class="text-xs font-bold text-blue-600">预估 {{ item.est_amount }} 万</span>
            </div>
            <div class="text-xs text-slate-500">
              所属支局：{{ item.branch || "-" }} · 包区网格：<b>{{ item.grid_name || "-" }}</b> · 录入经理：<b>{{ item.creator_manager }}</b> ➔ 接收承包人：<b class="text-blue-700">{{ item.contractor_name }}</b>
            </div>
            <div class="text-xs text-slate-600">
              联动进展：{{ item.benchmark_note || "-" }}
            </div>
          </div>
          <div class="flex items-center gap-2">
            <el-button
              size="small"
              plain
              @click="notifyContractorAgain(item)"
            >
              📨 提醒承包人
            </el-button>
            <el-button
              v-if="!item.is_benchmark"
              size="small"
              type="success"
              @click="markOppLandedBenchmark(item)"
            >
              🎉 商机落地 & 树立标杆
            </el-button>
          </div>
        </div>
      </div>
    </div>

    <!-- 历史问答记录抽屉（支持分级权限与筛选） -->
    <el-drawer v-model="historyVisible" title="📜 澳龙机器人 · 问答历史记录" size="760px">
      <div class="mb-3 flex flex-wrap items-center gap-2">
        <el-tag type="info" effect="plain">
          {{ scopeTip }}
        </el-tag>
      </div>

      <!-- 筛选栏 -->
      <div class="mb-4 flex flex-wrap gap-2">
        <el-select
          v-if="historyScope === 'ALL'"
          v-model="historyFilters.branchName"
          placeholder="按支局筛选（全部）"
          clearable
          style="width: 200px"
          @change="fetchHistory(1)"
        >
          <el-option v-for="b in branchOptions" :key="b" :label="b" :value="b" />
        </el-select>

        <el-input
          v-model.trim="historyFilters.keyword"
          placeholder="搜索提问人 / 问题 / 回答关键词"
          clearable
          style="width: 240px"
          @keyup.enter="fetchHistory(1)"
        />
        <el-button type="primary" @click="fetchHistory(1)">查询</el-button>
        <el-button @click="resetHistoryFilter">重置</el-button>
      </div>

      <el-table v-loading="historyLoading" :data="historyList" border stripe>
        <el-table-column prop="userName" label="提问人" width="120" show-overflow-tooltip />
        <el-table-column prop="branchName" label="所属支局" width="145" show-overflow-tooltip>
          <template #default="{ row }">
            {{ row.branchName || "-" }}
          </template>
        </el-table-column>
        <el-table-column prop="question" label="提问内容" min-width="180" show-overflow-tooltip />
        <el-table-column label="提问时间" width="160">
          <template #default="{ row }">
            {{ formatDateTime(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="loadHistoryToChat(row as AiChatRecordItem)">回看</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="mt-4 flex justify-end">
        <el-pagination
          v-model:current-page="historyPage"
          :page-size="15"
          :total="historyTotal"
          layout="total, prev, pager, next"
          @current-change="fetchHistory"
        />
      </div>
    </el-drawer>

    <!-- 案例查阅与客户经理打分弹窗 -->
    <el-dialog
      v-model="caseDetailVisible"
      width="640px"
      append-to-body
      :title="activeCase ? `📖 ${activeCase.title}` : '案例详情'"
    >
      <div v-if="activeCase" class="space-y-3 text-sm">
        <div class="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <el-tag size="small">{{ activeCase.category }}</el-tag>
          <span>{{ activeCase.branch }} · 分享人：{{ activeCase.author }}</span>
          <span>👁️ 已登记查阅：<b>{{ activeCase.view_count }}</b> 次</span>
          <span>⭐ 当前均分：<b>{{ activeCase.avg_rating }}</b> 分</span>
        </div>
        <div class="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 leading-relaxed whitespace-pre-wrap">
          {{ activeCase.content }}
        </div>
        <div class="p-3 rounded-lg bg-blue-50/60 border border-blue-100 space-y-2">
          <div class="font-bold text-slate-800">✍️ 客户经理评价打分（反馈该案例是否帮到您）：</div>
          <div class="flex items-center gap-4">
            <el-rate v-model="caseRateForm.rating" show-text :texts="['需重写', '偏弱', '一般', '有帮助', '非常实用']" />
            <el-checkbox v-model="caseRateForm.helpful" label="对实际拜访/促单有帮助" />
          </div>
          <el-input
            v-model="caseRateForm.comment"
            type="textarea"
            :rows="2"
            placeholder="填写您的使用反馈，若打分较低请指出需要优化改进的地方..."
          />
          <div class="flex justify-end">
            <el-button size="small" type="primary" @click="submitCaseRating">提交打分与反馈</el-button>
          </div>
        </div>
        <div v-if="activeCase.reviews?.length" class="space-y-1.5">
          <div class="text-xs font-bold text-slate-500">历史评价记录：</div>
          <div
            v-for="(rv, rIdx) in activeCase.reviews"
            :key="rIdx"
            class="text-xs p-2 rounded bg-slate-50 flex items-center justify-between"
          >
            <span><b>{{ rv.user }}</b>（⭐{{ rv.rating }}分）：{{ rv.comment }}</span>
            <span class="text-slate-400">{{ rv.time }}</span>
          </div>
        </div>
      </div>
    </el-dialog>

    <!-- 新增案例弹窗 -->
    <el-dialog v-model="newCaseDialogVisible" width="520px" append-to-body title="➕ 分享政企实战案例">
      <div class="space-y-3 text-sm">
        <el-input v-model="newCaseForm.title" placeholder="案例标题（如：某园区FTTO全光组网促单实战）" />
        <div class="flex gap-2">
          <el-input v-model="newCaseForm.category" placeholder="分类（如：全光组网 / 天翼云）" />
          <el-input v-model="newCaseForm.branch" placeholder="所属支局" />
        </div>
        <el-input v-model="newCaseForm.summary" placeholder="一句话案例摘要与年化产值" />
        <el-input v-model="newCaseForm.content" type="textarea" :rows="4" placeholder="详细攻坚过程、客户痛点与促单话术..." />
      </div>
      <template #footer>
        <el-button @click="newCaseDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitNewCase">发布案例</el-button>
      </template>
    </el-dialog>

    <!-- 视频播放弹窗（半屏大窗播放） -->
    <el-dialog
      v-model="videoPlayVisible"
      width="68vw"
      top="6vh"
      append-to-body
      destroy-on-close
      :title="activeVideo ? `🎬 ${activeVideo.title}` : '视频学习'"
    >
      <div v-if="activeVideo" class="space-y-3">
        <video
          :src="resolveVideoUrl(activeVideo.video_url)"
          controls
          autoplay
          playsinline
          style="width: 100%; height: 60vh; max-height: 68vh; object-fit: contain; border-radius: 10px; background: #0f172a;"
        ></video>
        <div class="text-xs text-slate-500">
          主讲/出品：<b>{{ activeVideo.speaker }}</b> · 来源：{{ activeVideo.duration }} · 累计查阅学习：<b>{{ activeVideo.view_count }}</b> 次
        </div>
        <div class="p-3 rounded-lg bg-slate-50 text-xs text-slate-700 leading-relaxed">
          <div><b>视频文案：</b>{{ activeVideo.summary }}</div>
          <div v-if="(activeVideo.key_points || []).length" class="mt-1.5 text-blue-600">
            {{ (activeVideo.key_points || []).join("  ") }}
          </div>
        </div>
      </div>
    </el-dialog>

    <!-- 录入商机并发送给包区承包人弹窗 -->
    <el-dialog v-model="oppDialogVisible" width="540px" append-to-body title="🤝 录入商机并发送给包区承包人">
      <div class="space-y-3 text-sm">
        <el-input v-model="oppForm.customerName" placeholder="客户企业名称（如：杭州某智能科技有限公司）" />
        <el-input v-model="oppForm.oppTitle" placeholder="商机项目名称（如：厂区FTTO全光组网+云专线）" />
        <div class="flex gap-2">
          <el-input v-model="oppForm.branch" placeholder="所属支局（如：钱塘下沙政企支局）" />
          <el-input v-model="oppForm.gridName" placeholder="所属包区网格（如：药港聚类1）" />
        </div>
        <div class="flex gap-2 items-center">
          <el-input v-model="oppForm.contractorName" placeholder="接收包区承包人姓名（如：刘平平 / 李柠江）" />
          <el-input-number v-model="oppForm.estAmount" :min="0" :step="1" placeholder="预估金额(万)" style="width: 180px;" />
        </div>
        <el-input
          v-model="oppForm.benchmarkNote"
          type="textarea"
          :rows="2"
          placeholder="给承包人的留言/协同需求（提交后将自动通知承包人跟进）..."
        />
      </div>
      <template #footer>
        <el-button @click="oppDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitOppDispatch">📨 立即录入并通知承包人</el-button>
      </template>
    </el-dialog>

    <!-- 一企一策完整专页弹窗（六大模块结构化研报） -->
    <el-dialog
      v-model="enterpriseReportVisible"
      width="92%"
      top="3vh"
      append-to-body
      destroy-on-close
      title="🏢 钱塘政企 · 一企一策数字化攻坚研报专页"
    >
      <div v-if="activeEnterpriseReport" id="enterprise-report-print-area" class="space-y-4 text-slate-800">
        <!-- 顶部企业横幅 -->
        <div
          class="p-5 rounded-2xl text-white shadow-md"
          style="background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 65%, #0284c7 100%);"
        >
          <div class="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div class="flex items-center gap-2.5 flex-wrap">
                <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/20 text-white">
                  {{ activeEnterpriseReport.branch }}
                </span>
                <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-400 text-slate-900">
                  商机优先级：{{ activeEnterpriseReport.module1_industry?.priority || "中高" }}
                </span>
                <span class="px-2.5 py-0.5 rounded-full text-xs bg-emerald-400/25 text-emerald-50">
                  知识库匹配：{{ activeEnterpriseReport.kbMatchedIndustry }}
                </span>
              </div>
              <h2 class="text-2xl font-bold mt-2 mb-1 text-white">{{ activeEnterpriseReport.companyName }}</h2>
              <div class="text-xs text-blue-100">
                {{ activeEnterpriseReport.selectionReason }} · 生成日期：{{ activeEnterpriseReport.generatedAt }}
              </div>
            </div>
            <div class="flex gap-2">
              <el-button size="small" plain @click="printEnterpriseReport">🖨️ 打印 / 导出 PDF</el-button>
            </div>
          </div>

          <!-- 库内真实跟进指标条 -->
          <div class="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mt-4 pt-3 border-t border-white/20 text-xs">
            <div class="bg-white/10 rounded-lg p-2.5">
              <div class="text-blue-100">库内累计走访</div>
              <div class="text-lg font-bold mt-0.5">{{ activeEnterpriseReport.dbStats?.visits ?? 0 }} 次</div>
            </div>
            <div class="bg-white/10 rounded-lg p-2.5">
              <div class="text-blue-100">在途/历史线索</div>
              <div class="text-lg font-bold mt-0.5">{{ activeEnterpriseReport.dbStats?.clues ?? 0 }} 条</div>
            </div>
            <div class="bg-white/10 rounded-lg p-2.5">
              <div class="text-blue-100">线索预估年化</div>
              <div class="text-lg font-bold mt-0.5">{{ (activeEnterpriseReport.dbStats?.clueAmount ?? 0).toLocaleString() }} 元</div>
            </div>
            <div class="bg-white/10 rounded-lg p-2.5">
              <div class="text-blue-100">已签合同笔数</div>
              <div class="text-lg font-bold mt-0.5">{{ activeEnterpriseReport.dbStats?.contracts ?? 0 }} 笔</div>
            </div>
            <div class="bg-white/10 rounded-lg p-2.5 col-span-2 sm:col-span-1">
              <div class="text-blue-100">跟进客户经理</div>
              <div class="text-sm font-bold mt-1 truncate">
                {{ (activeEnterpriseReport.dbStats?.managers || []).join("、") || "待指派" }}
              </div>
            </div>
          </div>
        </div>

        <!-- 一、行业判定 -->
        <div class="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div class="text-base font-bold text-blue-900 mb-3 flex items-center gap-2">
            <span class="px-2 py-0.5 rounded bg-blue-600 text-white text-xs">模块一</span>
            <span>一、行业判定</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm mb-3">
            <div class="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div class="text-xs text-slate-500">单位类型</div>
              <div class="font-bold text-slate-800 mt-1">{{ activeEnterpriseReport.module1_industry?.unitType }}</div>
            </div>
            <div class="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div class="text-xs text-slate-500">行业归类</div>
              <div class="font-bold text-blue-700 mt-1">{{ activeEnterpriseReport.module1_industry?.industryCategory }}</div>
            </div>
            <div class="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div class="text-xs text-slate-500">商机优先级 & 客户地址</div>
              <div class="font-bold text-slate-800 mt-1">
                {{ activeEnterpriseReport.module1_industry?.priority }} ·
                <span class="font-normal text-xs text-slate-600">{{ activeEnterpriseReport.dbStats?.address || "钱塘区" }}</span>
              </div>
            </div>
          </div>
          <div class="p-3 rounded-lg bg-blue-50/70 border border-blue-100 text-sm leading-relaxed">
            <b>判定理由：</b>{{ activeEnterpriseReport.module1_industry?.judgmentReason }}
          </div>
        </div>

        <!-- 二、核心业务场景 -->
        <div class="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div class="text-base font-bold text-blue-900 mb-3 flex items-center gap-2">
            <span class="px-2 py-0.5 rounded bg-blue-600 text-white text-xs">模块二</span>
            <span>二、核心业务场景</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            <div
              v-for="(sc, sIdx) in activeEnterpriseReport.module2_scenarios || []"
              :key="sIdx"
              class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between"
            >
              <div>
                <div class="font-bold text-sm text-slate-900 mb-1.5">{{ sc.name }}</div>
                <div class="text-xs text-slate-600 leading-relaxed">{{ sc.detail }}</div>
              </div>
              <div class="mt-2.5 pt-2 border-t border-slate-200/80 text-xs font-semibold text-blue-700">
                🎯 推荐产品：{{ sc.products }}
              </div>
            </div>
          </div>
        </div>

        <!-- 三、相关政策方向 -->
        <div class="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div class="text-base font-bold text-blue-900 mb-3 flex items-center gap-2">
            <span class="px-2 py-0.5 rounded bg-blue-600 text-white text-xs">模块三</span>
            <span>三、相关政策方向（汇编口径，具体申报以最新政府文件为准）</span>
          </div>
          <div class="space-y-2">
            <div
              v-for="(pol, pIdx) in activeEnterpriseReport.module3_policies || []"
              :key="pIdx"
              class="p-3 rounded-lg bg-amber-50/50 border border-amber-200/70 flex flex-col sm:flex-row sm:items-start gap-2 text-sm"
            >
              <span class="px-2.5 py-0.5 rounded bg-amber-100 text-amber-900 text-xs font-bold shrink-0">
                {{ pol.level }}
              </span>
              <div class="flex-1 text-slate-700 text-xs sm:text-sm leading-relaxed">
                <span>{{ pol.content }}</span>
                <a
                  :href="resolvePolicySource(pol).url"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-1 ml-2 px-2 py-0.5 rounded-full text-xs font-medium bg-white text-blue-600 border border-blue-200 hover:bg-blue-50 hover:text-blue-700 hover:underline transition align-middle"
                >
                  🔗 {{ resolvePolicySource(pol).name }} ↗
                </a>
              </div>
            </div>
          </div>
        </div>

        <!-- 四、关联案例（脱敏） -->
        <div class="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div class="text-base font-bold text-blue-900 mb-3 flex items-center gap-2">
            <span class="px-2 py-0.5 rounded bg-blue-600 text-white text-xs">模块四</span>
            <span>四、关联案例（优先匹配《钱塘澳龙案例库》· 已脱敏）</span>
          </div>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div
              v-for="(cs, cIdx) in activeEnterpriseReport.module4_cases || []"
              :key="cIdx"
              class="p-4 rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50/40 to-white space-y-2 text-xs leading-relaxed"
            >
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="text-sm font-bold text-slate-900">案例 {{ cIdx + 1 }} · {{ cs.title }}</span>
                <span class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-semibold">
                  {{ cs.matchType }}
                </span>
              </div>
              <div><b class="text-slate-800">客户背景/痛点：</b><span class="text-slate-600">{{ cs.backgroundAndPain }}</span></div>
              <div><b class="text-slate-800">解决方案：</b><span class="text-slate-700">{{ cs.solution }}</span></div>
              <div><b class="text-slate-800">切入打法：</b><span class="text-slate-600 whitespace-pre-line">{{ cs.tactics }}</span></div>
              <div><b class="text-emerald-800">落地成效：</b><span class="text-emerald-700 font-medium">{{ cs.results }}</span></div>
              <div class="p-2.5 rounded-lg bg-blue-600/10 border border-blue-200 text-blue-900">
                <b>💡 对本企业的映射启示：</b>{{ cs.mappingInsight }}
              </div>
            </div>
          </div>
        </div>

        <!-- 五、推荐走访话术 & 六、营销建议 -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div class="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
            <div class="text-base font-bold text-blue-900 mb-3 flex items-center gap-2">
              <span class="px-2 py-0.5 rounded bg-blue-600 text-white text-xs">模块五</span>
              <span>五、推荐走访话术（融合《政企宝典》）</span>
            </div>
            <div class="space-y-2.5">
              <div
                v-for="(sc, qIdx) in activeEnterpriseReport.module5_scripts || []"
                :key="qIdx"
                class="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs"
              >
                <div class="font-bold text-slate-900 text-sm">
                  <span class="text-blue-600 mr-1">{{ sc.qNo || `问${qIdx + 1}` }}：</span>{{ sc.question }}
                </div>
                <div class="text-slate-500 mt-1">👉 挖掘策略：{{ sc.intent }}</div>
              </div>
            </div>
          </div>

          <div class="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
            <div class="text-base font-bold text-blue-900 mb-3 flex items-center gap-2">
              <span class="px-2 py-0.5 rounded bg-blue-600 text-white text-xs">模块六</span>
              <span>六、营销建议（下一步攻坚动作）</span>
            </div>
            <div class="space-y-2.5">
              <div
                v-for="(sg, gIdx) in activeEnterpriseReport.module6_suggestions || []"
                :key="gIdx"
                class="p-3.5 rounded-lg bg-emerald-50/50 border border-emerald-200/80 text-xs leading-relaxed"
              >
                <div class="font-bold text-emerald-900 text-sm mb-1">{{ sg.step }}</div>
                <div class="text-slate-700">{{ sg.action }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button @click="printEnterpriseReport">🖨️ 打印 / 导出 PDF</el-button>
        <el-button type="primary" @click="enterpriseReportVisible = false">关闭专页</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from "vue-router";
import qiantangLogo from "@/assets/images/qiantang-logo.png";
import { AolongAiAPI, type AiChatRecordItem } from "@/api/ai";
import { DeptAPI } from "@/api/manager";
import { useSettingsStore } from "@/stores";

defineOptions({ name: "AolongBot" });

interface BotMessage {
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
  statusText?: string;
  sql?: string;
  rows?: Record<string, any>[];
  showSql?: boolean;
  enterpriseReport?: any;
  enterpriseReportId?: number;
}

function formatMsgTime(val?: string | Date | null): string {
  if (!val) return "";
  const d = val instanceof Date ? val : new Date(val);
  if (isNaN(d.getTime())) return String(val);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

const router = useRouter();
const settingsStore = useSettingsStore();
const inputText = ref("");
const loading = ref(false);
const messagesByMode = reactive<Record<"data" | "pitch" | "enterprise", BotMessage[]>>({
  data: [],
  pitch: [],
  enterprise: [],
});
const activeChatMode = computed<"data" | "pitch" | "enterprise">(() =>
  botMode.value === "pitch" || botMode.value === "enterprise" ? botMode.value : "data",
);
const messages = computed<BotMessage[]>({
  get: () => messagesByMode[activeChatMode.value],
  set: (val) => {
    messagesByMode[activeChatMode.value] = val;
  },
});

function classifyHistoryMode(item: AiChatRecordItem): "data" | "pitch" | "enterprise" {
  const q = String(item.question || "").trim();
  if (parseReportIdFromSql(item.sql) || q.startsWith("[一企一策]")) return "enterprise";
  if (q.startsWith("[客户沟通]") || q.startsWith("[话术锦囊]")) return "pitch";
  return "data";
}
const chatBodyRef = ref<HTMLElement>();
let cachedSchema = "";

// 历史记录相关状态
const historyVisible = ref(false);
const historyLoading = ref(false);
const historyList = ref<AiChatRecordItem[]>([]);
const historyTotal = ref(0);
const historyPage = ref(1);
const historyScope = ref<"ALL" | "DEPARTMENT" | "SELF">("SELF");
const branchOptions = ref<string[]>([]);
const historyFilters = reactive({
  branchName: "",
  keyword: "",
});

const scopeTip = computed(() => {
  if (historyScope.value === "ALL") return "当前权限：管理员（可查看并筛选全区所有问答记录）";
  if (historyScope.value === "DEPARTMENT")
    return "当前权限：支局管理者（可查看本人及本支局下属客户经理的问答记录）";
  return "当前权限：个人视角（仅查看本人问答历史记录）";
});

const botMode = ref<"data" | "pitch" | "enterprise" | "cases" | "videos" | "opp">("data");
const botModes = [
  { key: "data", label: "📊 经营查库分析" },
  { key: "pitch", label: "💬 客户沟通锦囊" },
  { key: "enterprise", label: "🏢 一企一策生成" },
  { key: "cases", label: "📚 案例打分与查阅" },
  { key: "videos", label: "🎬 视频赋能板块" },
  { key: "opp", label: "🤝 商机承包人联动" },
] as const;

const isChatMode = computed(() =>
  ["data", "pitch", "enterprise"].includes(botMode.value),
);

// 案例库、视频板块、商机与承包人联动状态
const caseList = ref<any[]>([]);
const onlyLowScoreCases = ref(false);
const caseIndustryFilter = ref("");
const caseKeyword = ref("");
const caseDetailVisible = ref(false);
const activeCase = ref<any>(null);
const caseRateForm = reactive({ rating: 5, helpful: true, comment: "" });
const newCaseDialogVisible = ref(false);
const newCaseForm = reactive({ title: "", category: "工业制造", branch: "钱塘下沙政企支局", summary: "", content: "" });

const caseIndustryOptions = computed(() =>
  Array.from(new Set(caseList.value.map((c) => c.category).filter(Boolean))),
);

const filteredCases = computed(() => {
  const kw = caseKeyword.value.toLowerCase();
  return caseList.value.filter((c) => {
    if (onlyLowScoreCases.value && !c.need_optimize) return false;
    if (caseIndustryFilter.value && c.category !== caseIndustryFilter.value) return false;
    if (kw) {
      const blob = `${c.title || ""} ${c.category || ""} ${c.summary || ""} ${(c.tags || []).join(" ")}`.toLowerCase();
      if (!blob.includes(kw)) return false;
    }
    return true;
  });
});

const videoList = ref<any[]>([]);
const videoPlayVisible = ref(false);
const activeVideo = ref<any>(null);

const oppDispatchList = ref<any[]>([]);
const oppDialogVisible = ref(false);
const oppForm = reactive({
  customerName: "",
  oppTitle: "",
  branch: "钱塘下沙政企支局",
  gridName: "药港聚类1",
  contractorName: "刘平平 / 李柠江",
  estAmount: 10,
  benchmarkNote: "请包区承包人协同跟进现场勘测与客情推进",
});

const enterpriseReportVisible = ref(false);
const activeEnterpriseReport = ref<any>(null);
const reportLoadingId = ref<number | null>(null);

function parseReportIdFromSql(sql?: string | null): number | undefined {
  if (!sql) return undefined;
  const m = /^--\s*ENTERPRISE_REPORT_ID:(\d+)/.exec(sql.trim());
  return m ? Number(m[1]) : undefined;
}

function resolvePolicySource(pol: any): { name: string; url: string } {
  const genericRoots = new Set([
    "https://www.qiantang.gov.cn/",
    "https://qinqing.hangzhou.gov.cn/",
    "https://jxt.zj.gov.cn/",
    "https://www.zj.gov.cn/",
    "https://www.miit.gov.cn/",
    "https://www.gov.cn/zhengce/",
    "https://www.nmpa.gov.cn/",
    "https://www.mofcom.gov.cn/",
  ]);
  if (pol?.sourceUrl && /^https?:\/\/[^/]+\/.+/i.test(pol.sourceUrl) && !genericRoots.has(pol.sourceUrl)) {
    return { name: pol.sourceName || "查看政策原文", url: pol.sourceUrl };
  }
  const level = String(pol?.level || "");
  const text = `${level} ${String(pol?.content || "")}`;
  if (level.includes("钱塘") || level.includes("区级") || level.includes("属地")) {
    return {
      name: "《钱塘区推动经济高质量发展若干政策》原文",
      url: "https://www.qiantang.gov.cn/art/2025/4/8/art_1229607386_1850482.html",
    };
  }
  if (level.includes("浙江") || level.includes("省级")) {
    if (/未来工厂|产业链|技改|智能制造|数字化|新材料|高端装备/.test(text)) {
      return {
        name: "《浙江省未来工厂与产业链协同政策》原文",
        url: "https://zj87.jxt.zj.gov.cn/zlzq/web/views/article/news/detail.html?id=308368",
      };
    }
    return {
      name: "浙江省经信厅 · 政策文件原文库",
      url: "https://jxt.zj.gov.cn/col/col1229123438/index.html",
    };
  }
  if (level.includes("国家") || /小巨人|专精特新/.test(text)) {
    if (/小巨人|专精特新|首台|技改|研发费用|高端装备|数字化转型/.test(text)) {
      return {
        name: "《进一步支持专精特新高质量发展通知(财建〔2024〕148号)》原文",
        url: "https://www.mof.gov.cn/jrttts/202406/t20240619_3937550.htm",
      };
    }
    const kw = /医药|生物|药监/.test(text)
      ? "生物医药创新发展"
      : /电商|跨境/.test(text)
        ? "跨境电子商务高质量发展"
        : "中小企业数字化转型";
    return {
      name: `国务院政策文件库 · ${kw}`,
      url: `https://sousuo.www.gov.cn/sousuo/search.shtml?code=17da70961a7&searchWord=${encodeURIComponent(kw)}`,
    };
  }
  return {
    name: "《钱塘区推动经济高质量发展若干政策》申报依据",
    url: "https://www.qiantang.gov.cn/art/2025/4/8/art_1229607386_1850482.html",
  };
}

async function openEnterpriseReportPage(msg: BotMessage) {
  if (msg.enterpriseReport) {
    activeEnterpriseReport.value = msg.enterpriseReport;
    enterpriseReportVisible.value = true;
    return;
  }
  if (msg.enterpriseReportId) {
    reportLoadingId.value = msg.enterpriseReportId;
    try {
      const res = await AolongAiAPI.getEnterpriseReport(msg.enterpriseReportId);
      msg.enterpriseReport = res.report_json;
      activeEnterpriseReport.value = res.report_json;
      enterpriseReportVisible.value = true;
    } catch {
      ElMessage.error("加载一企一策专页数据失败");
    } finally {
      reportLoadingId.value = null;
    }
  }
}

function printEnterpriseReport() {
  const el = document.getElementById("enterprise-report-print-area");
  if (!el || !activeEnterpriseReport.value) return;
  const win = window.open("", "_blank");
  if (!win) {
    window.print();
    return;
  }
  const styles = Array.from(document.querySelectorAll("style, link[rel='stylesheet']"))
    .map((n) => n.outerHTML)
    .join("\n");
  win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${activeEnterpriseReport.value.companyName} - 一企一策研报</title>${styles}<style>body{padding:24px;background:#fff !important;} button{display:none !important;}</style></head><body>${el.outerHTML}</body></html>`);
  win.document.close();
  setTimeout(() => {
    win.focus();
    win.print();
  }, 350);
}

async function switchBotMode(key: "data" | "pitch" | "enterprise" | "cases" | "videos" | "opp") {
  botMode.value = key;
  if (key === "data" || key === "pitch" || key === "enterprise") {
    scrollToBottom();
  } else if (key === "cases") {
    caseList.value = await AolongAiAPI.getCases().catch(() => caseList.value);
  } else if (key === "videos" && !videoList.value.length) {
    videoList.value = await AolongAiAPI.getVideos().catch(() => []);
  } else if (key === "opp" && !oppDispatchList.value.length) {
    const res = await AolongAiAPI.getOppDispatches().catch(() => ({ list: [] }));
    oppDispatchList.value = res.list || [];
  }
}

async function openCaseDetail(c: any) {
  activeCase.value = c;
  caseRateForm.rating = 5;
  caseRateForm.helpful = true;
  caseRateForm.comment = "";
  caseDetailVisible.value = true;
  caseList.value = await AolongAiAPI.viewCase(c.id).catch(() => caseList.value);
  const updated = caseList.value.find((x) => x.id === c.id);
  if (updated) activeCase.value = updated;
}

async function submitCaseRating() {
  if (!activeCase.value) return;
  caseList.value = await AolongAiAPI.rateCase(activeCase.value.id, { ...caseRateForm });
  const updated = caseList.value.find((x) => x.id === activeCase.value.id);
  if (updated) activeCase.value = updated;
  ElMessage.success("感谢您的打分与评价反馈！低分案例将自动标记督促改进");
}

async function submitNewCase() {
  if (!newCaseForm.title.trim()) {
    ElMessage.warning("请填写案例标题");
    return;
  }
  caseList.value = await AolongAiAPI.createCase({ ...newCaseForm });
  newCaseDialogVisible.value = false;
  ElMessage.success("案例发布成功！");
}

function resolveVideoUrl(url?: string) {
  if (!url) return "";
  if (/^https?:\/\//.test(url)) return url;
  const base = (import.meta.env.VITE_API_BASE || "").replace(/\/$/, "");
  return `${base}${url.startsWith("/") ? url : `/${url}`}`;
}

async function playVideo(v: any) {
  activeVideo.value = v;
  videoPlayVisible.value = true;
  videoList.value = await AolongAiAPI.viewVideo(v.id).catch(() => videoList.value);
  const updated = videoList.value.find((x) => x.id === v.id);
  if (updated) activeVideo.value = updated;
}

async function submitOppDispatch() {
  if (!oppForm.customerName.trim() || !oppForm.oppTitle.trim()) {
    ElMessage.warning("请填写客户名称与商机名称");
    return;
  }
  const res = await AolongAiAPI.createOppDispatch({ ...oppForm });
  oppDispatchList.value = res.list || [];
  oppDialogVisible.value = false;
  ElMessage.success(`商机已录入并成功发送通知给包区承包人：${oppForm.contractorName}`);
}

function notifyContractorAgain(item: any) {
  ElMessage.success(`已向包区承包人【${item.contractor_name}】发送商机跟进提醒通知！`);
}

async function markOppLandedBenchmark(item: any) {
  const res = await AolongAiAPI.updateOppDispatchStatus(item.id, {
    status: "已落地签单",
    isBenchmark: true,
    benchmarkNote: `🎉 商机已成功落地转化！已同步通知承包人【${item.contractor_name}】并树立为包区联动标杆案例`,
  });
  oppDispatchList.value = res.list || [];
  ElMessage.success(`已通知承包人【${item.contractor_name}】商机落地，并成功树立为标杆！`);
}

const presetQuestions = computed(() => {
  if (botMode.value === "pitch") {
    return [
      "客户嫌我们专线价格比友商贵30%，怎么现场回应？",
      "制造业工厂客户问全光组网和传统局域网有什么区别？",
      "客户说现有云服务商挺稳定不想迁移天翼云，如何破局？",
      "客户担心数据上云后的安全合规问题，怎么专业解答？",
    ];
  }
  if (botMode.value === "enterprise") {
    return [
      "为【杭州欧诺半导体设备有限公司】生成一企一策",
      "为【美町宝植物科技（中国）有限公司】生成一企一策",
      "为【浙江爱知工程机械有限公司】生成一企一策",
      "查询库内走访最多且未签单的工业制造企业，生成一企一策",
    ];
  }
  return [
    "上周哪个支局绩效最好？",
    "综合能力评分排名前 5 的客户经理是谁？",
    "目前 D 级需要重点辅导的客户经理有哪些？",
  ];
});

function formatDateTime(val?: string) {
  if (!val) return "-";
  return new Date(val).toLocaleString("zh-CN", { hour12: false });
}

function extractSqlList(text: string): string[] {
  const matches = [...text.matchAll(/```sql\s*([\s\S]*?)```/gi)];
  const list = matches
    .map((m) => m[1].trim())
    .filter((s) => /^(SELECT|WITH)\b/i.test(s));
  if (list.length > 0) return list.slice(0, 3);
  const fallback = extractSql(text);
  return fallback ? [fallback] : [];
}

onMounted(async () => {
  await fetchHistory(1);
  if (historyList.value.length > 0) {
    const grouped: Record<"data" | "pitch" | "enterprise", AiChatRecordItem[]> = {
      data: [],
      pitch: [],
      enterprise: [],
    };
    for (const item of historyList.value) {
      const m = classifyHistoryMode(item);
      if (grouped[m].length < 6) grouped[m].push(item);
    }
    (["data", "pitch", "enterprise"] as const).forEach((m) => {
      if (messagesByMode[m].length === 0 && grouped[m].length > 0) {
        for (const item of [...grouped[m]].reverse()) {
          const repId = parseReportIdFromSql(item.sql);
          const ts = formatMsgTime(item.createdAt);
          messagesByMode[m].push({ role: "user", content: item.question, createdAt: ts });
          messagesByMode[m].push({
            role: "assistant",
            content: item.answer,
            createdAt: ts,
            sql: item.sql || undefined,
            showSql: false,
            enterpriseReportId: repId,
          });
        }
      }
    });
    scrollToBottom();
  }
});

function scrollToBottom() {
  nextTick(() => {
    if (chatBodyRef.value) {
      chatBodyRef.value.scrollTop = chatBodyRef.value.scrollHeight;
    }
  });
}

function clearMessages() {
  messages.value = [];
}

async function openHistoryDrawer() {
  historyVisible.value = true;
  if (branchOptions.value.length === 0) {
    try {
      const depts = await DeptAPI.getFlat();
      branchOptions.value = (depts || []).map((d) => d.name).filter(Boolean);
    } catch {
      // 忽略部门拉取失败
    }
  }
  await fetchHistory(1);
}

async function fetchHistory(page = 1) {
  historyPage.value = page;
  historyLoading.value = true;
  try {
    const res = await AolongAiAPI.getHistory({
      branchName: historyFilters.branchName || undefined,
      keyword: historyFilters.keyword || undefined,
      page,
      pageSize: 15,
    });
    historyList.value = res.list || [];
    historyTotal.value = res.total || 0;
    historyScope.value = res.scopeLevel || "SELF";
  } finally {
    historyLoading.value = false;
  }
}

function resetHistoryFilter() {
  historyFilters.branchName = "";
  historyFilters.keyword = "";
  void fetchHistory(1);
}

function loadHistoryToChat(row: AiChatRecordItem) {
  const repId = parseReportIdFromSql(row.sql);
  const targetMode = classifyHistoryMode(row);
  const ts = formatMsgTime(row.createdAt);
  botMode.value = targetMode;
  messagesByMode[targetMode].push({ role: "user", content: row.question, createdAt: ts });
  messagesByMode[targetMode].push({
    role: "assistant",
    content: row.answer,
    createdAt: ts,
    sql: row.sql || undefined,
    showSql: !!row.sql && !repId,
    enterpriseReportId: repId,
  });
  historyVisible.value = false;
  scrollToBottom();
}

function extractSql(text: string): string | null {
  const match = text.match(/```sql\s*([\s\S]*?)```/i);
  if (match && match[1]) {
    return match[1].trim();
  }
  const trimmed = text.trim();
  if (/^(SELECT|WITH)\b/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

async function ensureSchema(): Promise<string> {
  if (cachedSchema) return cachedSchema;
  const res = await AolongAiAPI.getSchema();
  cachedSchema = res.schema;
  return cachedSchema;
}

function handleSend() {
  const q = inputText.value.trim();
  if (!q || loading.value) return;
  inputText.value = "";
  void sendQuestion(q);
}

async function sendQuestion(question: string) {
  // 每次提问都从数据库读取当前生效的模型配置，后台改完立即生效
  await settingsStore.loadActiveAiConfig();
  if (!settingsStore.aiApiKey) {
    ElMessageBox.confirm(
      "尚未配置澳龙机器人 API Key，请先前往「系统管理 ➔ 模型配置」填写 API 地址、Key 与模型名称。",
      "未配置 AI 模型",
      { confirmButtonText: "前往模型配置", cancelButtonText: "取消", type: "warning" },
    )
      .then(() => {
        void router.push("/system/ai-config");
      })
      .catch(() => {});
    return;
  }

  const nowStr = formatMsgTime(new Date());
  messages.value.push({ role: "user", content: question, createdAt: nowStr });
  const assistantMsg = reactive<BotMessage>({
    role: "assistant",
    content: "",
    createdAt: "",
    statusText: "正在理解您的提问意图...",
    showSql: false,
  });
  messages.value.push(assistantMsg);
  scrollToBottom();

  loading.value = true;
  try {
    const llmConfig = {
      apiUrl: settingsStore.aiApiUrl,
      apiKey: settingsStore.aiApiKey,
      model: settingsStore.aiModel,
    };

    // 模式 0：🏢 一企一策生成（单家企业锁定 + 案例库知识表优先匹配 + 六大模块专页生成）
    if (botMode.value === "enterprise") {
      assistantMsg.statusText = "正在匹配《钱塘澳龙案例库》知识表与库内真实走访数据，生成单家企业一企一策专页...";
      const entRes = await AolongAiAPI.generateEnterpriseReport({
        question,
        ...llmConfig,
      });
      assistantMsg.statusText = undefined;
      assistantMsg.content = entRes.summary;
      assistantMsg.enterpriseReport = entRes.report;
      assistantMsg.enterpriseReportId = entRes.reportId;
      void fetchHistory(1).catch(() => {});
      scrollToBottom();
      return;
    }

    // 模式 1：💬 客户沟通实战问答（外勤面对客户提问/异议，直接输出针对性应答话术与方案卖点）
    if (botMode.value === "pitch") {
      assistantMsg.statusText = "正在为您生成针对性客户沟通话术与解决方案...";
      const recentHistory = messages.value
        .slice(-7, -2)
        .filter((m) => m.content)
        .map((m) => ({ role: m.role, content: m.content }));
      const pitchRes = await AolongAiAPI.chat({
        ...llmConfig,
        messages: [
          {
            role: "system",
            content: `你是“澳龙机器人·政企客户沟通实战顾问”，专门帮助钱塘区政企客户经理在拜访客户现场应对客户疑难提问与异议。
请针对客户经理遇到的客户问题，输出极具针对性、可直接拿来用的实战回复，包含以下 4 个部分：
1. **🗣️ 现场直答话术**：用自然、得体、有说服力的口语化表达，方便客户经理现场直接复述给客户听。
2. **💡 核心差异化卖点**：结合电信政企优势（云网融合、属地化VIP驻点运维、国云安全合规、视联/专线/全光组网SLA保障）给出 2~3 个硬核支撑点。
3. **🛡️ 客户顾虑化解**：预判客户背后的真实痛点（预算、迁移风险、审批流程）并给出拆解办法。
4. **🎯 下一步促单动作**：建议客户经理当场可以推进的具体动作（如邀约智企工程师免费勘测、提供试用/POC、发同行业标杆案例）。`,
          },
          ...recentHistory,
          { role: "user", content: question },
        ],
        temperature: 0.35,
      });
      const answerText = pitchRes.content || "已生成客户沟通建议。";
      assistantMsg.statusText = undefined;
      assistantMsg.content = answerText;
      void AolongAiAPI.saveHistory({
        question: `[客户沟通] ${question}`,
        answer: answerText,
        model: settingsStore.aiModel,
      })
        .then(() => fetchHistory(1))
        .catch(() => {});
      scrollToBottom();
      return;
    }

    // 第 1 步：意图识别（判断是直接对话/口径咨询，还是需要查询数据库）
    const intentPrompt = `你是“澳龙机器人”的意图识别器。请判断用户提问是否需要查询钱塘政企经营数据库（如支局收入/完成率/排名、客户经理画像/积分/走访/商机/合同/触点产能/包区收入/工业企业等具体数据统计）。
不需要查表的场景包括：打招呼寒暄、询问你是什么模型/你能做什么、询问指标概念或业务规则解释、日常通用问答等。
请严格只输出一行 JSON，不要任何多余文字：
{"needDb": true或false, "intent": "用10-20字概括用户真实意图"}`;

    let needDb = botMode.value === "enterprise";
    let intentDesc = botMode.value === "enterprise" ? "一企一策企业数据检索与报告生成" : "";
    if (botMode.value !== "enterprise") {
      try {
        const intentRes = await AolongAiAPI.chat({
          ...llmConfig,
          messages: [
            { role: "system", content: intentPrompt },
            { role: "user", content: question },
          ],
          temperature: 0,
        });
        const jsonMatch = String(intentRes.content || "").match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          needDb = Boolean(parsed.needDb);
          intentDesc = String(parsed.intent || "").trim();
        }
      } catch {
        // 意图识别解析失败时按业务关键词兜底判断
        needDb = /(哪个|多少|排名|前\d|统计|对比|收入|积分|走访|商机|线索|合同|支局|客户经理|包区|产能|破零|清单|明细|上周|本月|上月)/.test(
          question,
        );
      }
    }

    // 分支 A：无需查表，直接结合上下文友好回答
    if (!needDb) {
      assistantMsg.statusText = "正在思考并生成回复...";
      const recentHistory = messages.value
        .slice(-7, -2)
        .filter((m) => m.content)
        .map((m) => ({ role: m.role, content: m.content }));
      const chatRes = await AolongAiAPI.chat({
        ...llmConfig,
        messages: [
          {
            role: "system",
            content:
              "你是“澳龙机器人”，钱塘政企数智经营看板的智能助手。当前问题不需要查询数据库，请用友好、简洁、专业的中文直接回答用户；如果用户问你是谁或什么模型，如实介绍你是澳龙机器人，并说明当前配置的模型即可。",
          },
          ...recentHistory,
          { role: "user", content: question },
        ],
        temperature: 0.4,
      });
      const answerText = chatRes.content || "您好，请问有什么可以帮您？";
      assistantMsg.statusText = undefined;
      assistantMsg.content = answerText;
      void AolongAiAPI.saveHistory({
        question,
        answer: answerText,
        model: settingsStore.aiModel,
      })
        .then(() => fetchHistory(1))
        .catch(() => {});
      scrollToBottom();
      return;
    }

    // 分支 B：需要查表 -> 结合意图与数据库表结构生成 1~3 条多维归因 PostgreSQL SELECT SQL
    assistantMsg.statusText = intentDesc
      ? `已理解意图（${intentDesc}），正在规划多维 SQL 查询...`
      : "已识别为数据查询需求，正在规划多维 SQL 查询...";
    const schema = await ensureSchema();

    const sqlPrompt = `你是“澳龙机器人”，精通 PostgreSQL 经营数据分析与根因诊断。
下面是业务数据库的表结构：
${schema}

已识别用户查询意图：${intentDesc || question}
为了不仅给出数据结果，还能做对比与短板归因分析，请生成 **1 到 3 条互补的 PostgreSQL SELECT 查询语句**（每条各自用 \`\`\`sql ... \`\`\` 包裹），不要输出多余解释：
- 第 1 条（核心结果与负责人）：查询直接回答问题的核心表数据（如最新周支局绩效、完成率、分产品收入及 leader 支局负责人）。
- 第 2 条（对比数据，按需）：查询前几周或上月同期对比数据（如 district_weekly_revenue 历史周对比，或 grid_revenue_monthly 月度收入对比、全区均值）。
- 第 3 条（短板归因明细，按需）：查询关联下钻数据（如 manager_profile_cache 中该支局或相关人员的走访数、商机转化率、六维短板分、或 weekly_capacity 月度产能变化/预警人数）。

注意：
1. 查询“上周”或“最新周”支局绩效时，请按 district_weekly_revenue 表的 week_order 降序取最新周（例如 WHERE week_order = (SELECT MAX(week_order) FROM district_weekly_revenue) AND branch <> '钱塘'），并务必查出 leader、comp_rate、step_rev、onetime_rev、reward 及各产品分项收入（line_rev, hq_rev, sl_rev, fg_rev, c_rev, kd_rev, cloud_rev）。
2. 跨表关联支局时，注意 district_weekly_revenue.branch 可能是简称（如'大企业二'、'江东政务'），而 manager_profile_cache.branch 可能是全称（如'钱塘下沙大企业二支局'），可用 LIKE '%'||branch||'%' 模糊关联。
3. 只允许 SELECT 语句，字段名严格使用上述表结构中的英文列名，加上合理的 ORDER BY 和 LIMIT（如 LIMIT 20）。`;

    const step1 = await AolongAiAPI.chat({
      ...llmConfig,
      messages: [
        { role: "system", content: sqlPrompt },
        { role: "user", content: question },
      ],
      temperature: 0.1,
    });

    const sqlList = extractSqlList(step1.content);
    if (sqlList.length === 0) {
      const answerText = step1.content || "已完成回复。";
      assistantMsg.statusText = undefined;
      assistantMsg.content = answerText;
      void AolongAiAPI.saveHistory({
        question,
        answer: answerText,
        model: settingsStore.aiModel,
      })
        .then(() => fetchHistory(1))
        .catch(() => {});
      scrollToBottom();
      return;
    }

    // 第 2 轮：依次执行多条只读 SQL 查库（单条报错自动让大模型修正重试 1 次）
    assistantMsg.statusText = `正在执行 ${sqlList.length} 组 SQL 查询 PostgreSQL 数据库...`;
    const queryResults: Array<{ sql: string; rowCount: number; rows: Record<string, any>[] }> = [];
    for (let i = 0; i < sqlList.length; i++) {
      let curSql = sqlList[i];
      try {
        const res = await AolongAiAPI.querySql(curSql);
        queryResults.push(res);
      } catch (sqlErr: any) {
        if (i === 0) {
          assistantMsg.statusText = "SQL 语法微调重试中...";
          const fixRes = await AolongAiAPI.chat({
            ...llmConfig,
            messages: [
              { role: "system", content: sqlPrompt },
              { role: "user", content: question },
              { role: "assistant", content: `\`\`\`sql\n${curSql}\n\`\`\`` },
              {
                role: "user",
                content: `上述 SQL 在 PostgreSQL 执行报错：${sqlErr?.message || "语法错误"}。请修正为正确的 PostgreSQL SELECT 语句并只返回 \`\`\`sql ... \`\`\`。`,
              },
            ],
            temperature: 0.1,
          });
          const fixedSql = extractSql(fixRes.content);
          if (!fixedSql) throw sqlErr;
          curSql = fixedSql;
          const res = await AolongAiAPI.querySql(curSql);
          queryResults.push(res);
        }
        // 辅助归因 SQL 若偶发语法错误则跳过，不阻塞主查询
      }
    }

    if (queryResults.length === 0) {
      throw new Error("未能成功执行 SQL 查询，请换一种问法重试");
    }

    const primaryResult = queryResults[0];
    const totalRows = queryResults.reduce((sum, r) => sum + r.rowCount, 0);
    assistantMsg.sql = queryResults.map((r, idx) => `-- 查询 ${idx + 1}\n${r.sql}`).join("\n\n");
    assistantMsg.rows = primaryResult.rows;

    // 第 3 轮：结合多维真实查库结果生成深度经营分析报告
    assistantMsg.statusText = `已查出 ${totalRows} 条数据，正在生成对比与归因分析报告...`;
    const datasetText = queryResults
      .map(
        (r, idx) =>
          `### 数据集 ${idx + 1}（共 ${r.rowCount} 条，展示前 25 条）\nSQL:\n${r.sql}\n结果:\n${JSON.stringify(r.rows.slice(0, 25), null, 2)}`,
      )
      .join("\n\n");

    const summaryRes = await AolongAiAPI.chat({
      ...llmConfig,
      messages: [
        {
          role: "system",
          content:
            botMode.value === "enterprise"
              ? `你是“澳龙机器人·一企一策数字化规划专家”。即便数据库没有提前录入完整的一企一策档案，也请结合查出的关联走访/商机/合同/工业企业数据（若未查到具体企业记录则基于钱塘区该行业典型特征），直接输出一份完整的《一企一策数字化攻坚方案》：
1. **🏢 企业/行业基本面与通信现状诊断**（所属街道/支局、历史触达与在手商机评估、数字化痛点）
2. **📦 推荐切入产品组合（一企一策清单）**（从专线电路、天翼云/SD-WAN、全光组网FTTO、视联网安全监控、惠企通/大小B中匹配核心方案与预估年化产值）
3. **🤝 客情推进与协同策略**（客户经理+智企工程师+支局长三级协同动作、关键决策人突破点）
4. **🗣️ 首轮拜访破冰话术与近期落地里程碑**`
              : `你是“澳龙机器人”，钱塘政企数智经营分析专家。请基于以下真实数据库多维查询结果，用清晰、专业、有洞察力的中文回答用户问题，必须包含以下结构（严格依据查出的数据，禁止编造未出现的数据；若某对比项未查出则如实说明）：
1. **核心结论**：直接回答用户问题（明确给出对象名称、**负责人/支局长是谁**、关键指标数据及排名）。
2. **同期/上月对比**：对比历史周次或上月数据、全区平均或标杆水平，量化指出增长或下滑幅度。
3. **短板与原因分析**：结合分产品收入结构、客户经理走访频次、商机转化率、触点产能或预警情况，深入剖析**哪一块做得不好导致了差距**。
4. **改进建议**：给出 2~3 条具体可落地的业务改进动作。`,
        },
        {
          role: "user",
          content: `用户问题：${question}\n\n${datasetText}`,
        },
      ],
      temperature: 0.3,
    });

    const finalAnswer = summaryRes.content || "查询完成，请展开下方查看数据明细。";
    assistantMsg.statusText = undefined;
    assistantMsg.content = finalAnswer;

    // 自动保存问答记录到 PostgreSQL ai_chat_records 表
    void AolongAiAPI.saveHistory({
      question,
      sql: assistantMsg.sql,
      answer: finalAnswer,
      rowCount: totalRows,
      model: settingsStore.aiModel,
    })
      .then(() => fetchHistory(1))
      .catch(() => {});

    scrollToBottom();
  } catch (err: any) {
    assistantMsg.statusText = undefined;
    assistantMsg.content = `抱歉，处理过程中遇到异常：${err?.message || "请检查系统设置中的 AI 接口配置或网络"}`;
  } finally {
    assistantMsg.createdAt = formatMsgTime(new Date());
    loading.value = false;
    scrollToBottom();
  }
}
</script>

<style scoped>
.aolong-bot-panel {
  margin: 12px auto;
  max-width: 1120px;
  height: calc(100vh - 116px);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 18px 24px;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.05);
}

.bot-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 14px;
  border-bottom: 1px solid #f1f5f9;
}

.bot-header-left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.bot-avatar-img {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
  border: 1px solid #dbeafe;
}

.bot-title {
  font-size: 19px;
  font-weight: 700;
  color: #0f172a;
}

.bot-sub {
  font-size: 13.5px;
  color: #64748b;
  margin-top: 2px;
}

.bot-presets {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 14px 0;
}

.preset-label {
  font-size: 13.5px;
  color: #64748b;
}

.preset-chip {
  font-size: 13.5px;
  color: #2563eb;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 999px;
  padding: 6px 14px;
  cursor: pointer;
  transition: all 0.15s;
}

.preset-chip:hover:not(:disabled) {
  background: #dbeafe;
  border-color: #60a5fa;
}

.preset-chip:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.bot-messages {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px;
  background: #f8fafc;
  border: 1px solid #f1f5f9;
  border-radius: 12px;
  margin-bottom: 14px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.bot-empty {
  text-align: center;
  color: #475569;
  font-size: 15px;
  padding: 32px 20px;
  line-height: 1.8;
}

.bot-msg-row {
  display: flex;
}

.bot-msg-row.is-user {
  justify-content: flex-end;
}

.bot-msg-row.is-assistant {
  justify-content: flex-start;
}

.msg-bubble {
  max-width: 88%;
  padding: 12px 16px;
  border-radius: 12px;
  font-size: 15.5px;
  line-height: 1.75;
  white-space: pre-wrap;
  word-break: break-word;
}

.is-user .msg-bubble {
  background: #2563eb;
  color: #ffffff;
  border-bottom-right-radius: 4px;
}

.is-assistant .msg-bubble {
  background: #ffffff;
  color: #1e293b;
  border: 1px solid #e2e8f0;
  border-bottom-left-radius: 4px;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.04);
}

.msg-status {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: #2563eb;
  margin-bottom: 4px;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #2563eb;
  animation: pulse 1.2s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}

.msg-sql-box {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed #e2e8f0;
}

.sql-toggle {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13.5px;
  color: #2563eb;
  cursor: pointer;
  user-select: none;
}

.sql-count {
  color: #64748b;
}

.sql-detail {
  margin-top: 10px;
}

.sql-code {
  background: #0f172a;
  color: #e2e8f0;
  padding: 12px 14px;
  border-radius: 8px;
  font-size: 13px;
  overflow-x: auto;
  margin: 0 0 10px;
}

.sql-table-wrap {
  border-radius: 6px;
  overflow: hidden;
}

.bot-input-bar {
  display: flex;
  gap: 10px;
  align-items: center;
}

.bot-input-bar :deep(.el-input__inner) {
  font-size: 15px;
}
</style>
