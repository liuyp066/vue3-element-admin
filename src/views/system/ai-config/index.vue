<template>
  <div class="app-container">
    <el-card shadow="never" class="max-w-3xl">
      <template #header>
        <div class="flex items-center justify-between">
          <div>
            <div class="text-base font-bold text-slate-800">🤖 澳龙机器人 · 大模型配置</div>
            <div class="text-xs text-slate-500 mt-1">
              配置后的模型与 API Key 将用于「澳龙机器人」的智能意图识别、自动写 SQL 查库与经营问答
            </div>
          </div>
          <el-tag :type="settingsStore.aiApiKey ? 'success' : 'info'">
            {{ settingsStore.aiApiKey ? "已配置 Key" : "未配置 Key" }}
          </el-tag>
        </div>
      </template>

      <el-form label-width="130px" class="mt-2">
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

        <el-form-item label="API 接口地址" required>
          <el-input
            v-model.trim="form.apiUrl"
            placeholder="兼容 OpenAI 格式，例如 https://api.deepseek.com/v1"
            clearable
          />
          <div class="text-xs text-slate-400 mt-1">
            支持 AIStore、DeepSeek、OpenAI、通义千问（DashScope兼容模式）、智谱GLM、Moonshot 等标准 /v1 接口
          </div>
        </el-form-item>

        <el-form-item label="模型名称 (Model)" required>
          <el-input
            v-model.trim="form.model"
            placeholder="例如 deepseek-chat / gpt-4o-mini / qwen-plus"
            clearable
          />
        </el-form-item>

        <el-form-item label="API Key (密钥)" required>
          <el-input
            v-model.trim="form.apiKey"
            type="password"
            show-password
            placeholder="请输入您的 API Key (sk-...)"
            clearable
          />
        </el-form-item>

        <el-form-item>
          <div class="flex gap-3">
            <el-button type="primary" @click="saveConfig">保存配置</el-button>
            <el-button type="success" plain :loading="testLoading" @click="testConnection">
              {{ testLoading ? "测试连接中..." : "测试模型连通性" }}
            </el-button>
            <el-button @click="router.push('/aolong-bot')">前往澳龙机器人 →</el-button>
          </div>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from "vue-router";
import { AolongAiAPI } from "@/api/ai";
import { useSettingsStore } from "@/stores";

defineOptions({ name: "AiModelConfig" });

const router = useRouter();
const settingsStore = useSettingsStore();
const testLoading = ref(false);

const form = reactive({
  apiUrl: settingsStore.aiApiUrl,
  apiKey: settingsStore.aiApiKey,
  model: settingsStore.aiModel,
});

const presets = [
  { name: "AIStore", apiUrl: "https://aistore.hztele.com.cn/v1", model: "deepseek-v4-flash" },
  { name: "DeepSeek", apiUrl: "https://api.deepseek.com/v1", model: "deepseek-chat" },
  { name: "通义千问 (Qwen)", apiUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen-plus" },
  { name: "智谱 GLM", apiUrl: "https://open.bigmodel.cn/api/paas/v4", model: "glm-4-flash" },
  { name: "Moonshot (Kimi)", apiUrl: "https://api.moonshot.cn/v1", model: "moonshot-v1-8k" },
  { name: "OpenAI", apiUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
];

function applyPreset(p: { apiUrl: string; model: string }) {
  form.apiUrl = p.apiUrl;
  form.model = p.model;
  ElMessage.info(`已填充 ${p.apiUrl} 与模型 ${p.model}`);
}

function saveConfig() {
  if (!form.apiUrl || !form.model) {
    ElMessage.warning("请填写 API 接口地址与模型名称");
    return;
  }
  settingsStore.aiApiUrl = form.apiUrl;
  settingsStore.aiApiKey = form.apiKey;
  settingsStore.aiModel = form.model;
  ElMessage.success("模型配置已保存！澳龙机器人将立即使用该模型");
}

async function testConnection() {
  if (!form.apiUrl || !form.apiKey || !form.model) {
    ElMessage.warning("请先填写完整的 API 地址、Key 和模型名称");
    return;
  }
  saveConfig();
  testLoading.value = true;
  try {
    const res = await AolongAiAPI.chat({
      apiUrl: form.apiUrl,
      apiKey: form.apiKey,
      model: form.model,
      messages: [{ role: "user", content: "你好，请简短回复：模型连接测试成功" }],
    });
    ElMessage.success(`连接成功！模型回复：${res.content.slice(0, 40)}`);
  } catch (err: any) {
    ElMessage.error(err?.message || "连接测试失败，请检查地址或 Key");
  } finally {
    testLoading.value = false;
  }
}
</script>
