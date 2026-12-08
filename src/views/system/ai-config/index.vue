<template>
  <div class="app-container">
    <el-card shadow="never">
      <template #header>
        <div class="flex items-center justify-between">
          <div>
            <div class="text-base font-bold text-slate-800">🤖 澳龙机器人 · 大模型配置</div>
            <div class="text-xs text-slate-500 mt-1">
              配置保存在数据库中；每条记录 = 一个模型 + 接口地址 + Key，可添加多条并随时切换生效项
            </div>
          </div>
          <el-button type="primary" @click="openDialog()">新增配置</el-button>
        </div>
      </template>

      <el-table v-loading="loading" :data="configs" border>
        <el-table-column label="备注名" min-width="140">
          <template #default="{ row }">{{ row.name || "—" }}</template>
        </el-table-column>
        <el-table-column label="API 地址" prop="apiUrl" min-width="230" show-overflow-tooltip />
        <el-table-column label="模型" prop="model" width="170" />
        <el-table-column label="API Key" width="170">
          <template #default="{ row }">
            <span class="font-mono text-xs">{{ maskKey(row.apiKey) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.isActive ? 'success' : 'info'" size="small">
              {{ row.isActive ? "生效中" : "待用" }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="300" align="center">
          <template #default="{ row }">
            <el-button
              v-if="!row.isActive"
              link
              type="primary"
              size="small"
              @click="activate(row)"
            >
              设为生效
            </el-button>
            <el-button link type="primary" size="small" @click="openDialog(row)">编辑</el-button>
            <el-button
              link
              type="success"
              size="small"
              :loading="testingId === row.id"
              @click="test(row)"
            >
              测试
            </el-button>
            <el-button link type="danger" size="small" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="text-xs text-slate-400 mt-3">
        当前生效：{{ activeName || "未配置" }} —— 澳龙机器人每次提问都会从数据库读取该配置
      </div>
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="editingId ? '编辑模型配置' : '新增模型配置'"
      width="560px"
    >
      <el-form label-width="110px">
        <el-form-item label="快捷厂商预设">
          <div class="flex flex-wrap gap-2">
            <el-button
              v-for="p in presets"
              :key="p.name"
              size="small"
              plain
              @click="applyPreset(p)"
            >
              {{ p.name }}
            </el-button>
          </div>
        </el-form-item>
        <el-form-item label="备注名">
          <el-input v-model.trim="form.name" placeholder="选填，例如「生产环境 DeepSeek」" clearable />
        </el-form-item>
        <el-form-item label="API 接口地址" required>
          <el-input
            v-model.trim="form.apiUrl"
            placeholder="兼容 OpenAI 格式，例如 https://api.deepseek.com/v1"
            clearable
          />
        </el-form-item>
        <el-form-item label="模型名称" required>
          <el-input v-model.trim="form.model" placeholder="例如 deepseek-chat / qwen-plus" clearable />
        </el-form-item>
        <el-form-item label="API Key" required>
          <el-input
            v-model.trim="form.apiKey"
            type="password"
            show-password
            placeholder="请输入 API Key (sk-...)"
            clearable
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { AolongAiAPI } from "@/api/ai";
import type { AiModelConfig, AiModelConfigInput } from "@/api/ai";
import { useSettingsStore } from "@/stores";

defineOptions({ name: "AiModelConfig" });

const settingsStore = useSettingsStore();
const configs = ref<AiModelConfig[]>([]);
const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const editingId = ref<string | null>(null);
const testingId = ref<string | null>(null);

const activeName = computed(() => {
  const active = configs.value.find((item) => item.isActive);
  return active ? `${active.name || "未命名"} · ${active.model}` : "";
});

const presets = [
  { name: "AIStore", apiUrl: "https://aistore.hztele.com.cn/v1", model: "deepseek-v4-flash" },
  { name: "DeepSeek", apiUrl: "https://api.deepseek.com/v1", model: "deepseek-chat" },
  { name: "通义千问 (Qwen)", apiUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen-plus" },
  { name: "智谱 GLM", apiUrl: "https://open.bigmodel.cn/api/paas/v4", model: "glm-4-flash" },
  { name: "Moonshot (Kimi)", apiUrl: "https://api.moonshot.cn/v1", model: "moonshot-v1-8k" },
  { name: "OpenAI", apiUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
];

const form = reactive<AiModelConfigInput>({
  name: "",
  apiUrl: "",
  apiKey: "",
  model: "",
});

function maskKey(key: string) {
  if (!key) return "—";
  return key.length <= 8 ? "••••" : `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

function applyPreset(p: { apiUrl: string; model: string }) {
  form.apiUrl = p.apiUrl;
  form.model = p.model;
}

async function loadConfigs() {
  loading.value = true;
  try {
    configs.value = await AolongAiAPI.getModelConfigs();
    await settingsStore.loadActiveAiConfig();
  } catch {
    // 请求拦截器已统一提示
  } finally {
    loading.value = false;
  }
}

onMounted(loadConfigs);

function openDialog(row?: any) {
  editingId.value = row?.id ?? null;
  form.name = row?.name ?? "";
  form.apiUrl = row?.apiUrl ?? "https://api.deepseek.com/v1";
  form.model = row?.model ?? "deepseek-chat";
  form.apiKey = row?.apiKey ?? "";
  dialogVisible.value = true;
}

async function submit() {
  if (!form.apiUrl || !form.model || !form.apiKey) {
    ElMessage.warning("请填写 API 地址、模型名称与 Key");
    return;
  }
  saving.value = true;
  try {
    if (editingId.value) {
      await AolongAiAPI.updateModelConfig(editingId.value, form);
    } else {
      await AolongAiAPI.createModelConfig(form);
    }
    dialogVisible.value = false;
    ElMessage.success("已保存到数据库");
    await loadConfigs();
  } catch (e: any) {
    ElMessage.error(e?.message || "保存失败");
  } finally {
    saving.value = false;
  }
}

async function activate(row: any) {
  try {
    await AolongAiAPI.activateModelConfig(row.id);
    ElMessage.success(`已切换为「${row.name || row.model}」`);
    await loadConfigs();
  } catch (e: any) {
    ElMessage.error(e?.message || "切换失败");
  }
}

async function remove(row: any) {
  try {
    await ElMessageBox.confirm(`确认删除配置「${row.name || row.model}」？`, "删除确认", {
      type: "warning",
    });
  } catch {
    return;
  }
  try {
    await AolongAiAPI.deleteModelConfig(row.id);
    ElMessage.success("已删除");
    await loadConfigs();
  } catch (e: any) {
    ElMessage.error(e?.message || "删除失败");
  }
}

async function test(row: any) {
  testingId.value = row.id;
  try {
    const res = await AolongAiAPI.chat({
      apiUrl: row.apiUrl,
      apiKey: row.apiKey,
      model: row.model,
      messages: [{ role: "user", content: "你好，请简短回复：连接成功" }],
    });
    ElMessage.success(`连接成功：${res.content.slice(0, 40)}`);
  } catch (e: any) {
    ElMessage.error(e?.message || "连接失败");
  } finally {
    testingId.value = null;
  }
}
</script>
