import { SidebarColor, ThemeMode } from "@/enums";
import type { LayoutMode, TagsViewStyle } from "@/enums";
import {
  applyTheme,
  generateThemeColors,
  resolveThemeMode,
  toggleDarkMode,
  toggleSidebarColor,
  watchSystemTheme,
} from "@/utils/theme";
import { STORAGE_KEYS } from "@/constants";
import { defaults, themePalettePresets } from "@/settings";
import type { ThemeColorMap, ThemeColorName } from "@/settings";

const CUSTOM_THEME_PALETTE = "custom";
const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

export const useSettingsStore = defineStore("setting", () => {
  // 界面显示
  const settingsVisible = ref(false);
  const showTagsView = useStorage(STORAGE_KEYS.SHOW_TAGS_VIEW, defaults.showTagsView);
  const tagsViewStyle = useStorage<TagsViewStyle>(
    STORAGE_KEYS.TAGS_VIEW_STYLE,
    defaults.tagsViewStyle,
  );
  const showAppLogo = useStorage(STORAGE_KEYS.SHOW_APP_LOGO, defaults.showAppLogo);
  const showWatermark = useStorage(STORAGE_KEYS.SHOW_WATERMARK, defaults.showWatermark);
  const pageSwitchingAnimation = useStorage(
    STORAGE_KEYS.PAGE_SWITCHING_ANIMATION,
    defaults.pageSwitchingAnimation,
  );

  // 布局
  const layout = useStorage<LayoutMode>(STORAGE_KEYS.LAYOUT, defaults.layout as LayoutMode);
  const sidebarColorScheme = useStorage(
    STORAGE_KEYS.SIDEBAR_COLOR_SCHEME,
    defaults.sidebarColorScheme,
  );

  // 主题
  const theme = useStorage<ThemeMode>(STORAGE_KEYS.THEME, defaults.theme);
  const themePalette = useStorage<string>(STORAGE_KEYS.THEME_PALETTE, defaults.themePalette);
  const themeColors = useStorage<ThemeColorMap>(STORAGE_KEYS.THEME_COLORS, {
    ...defaults.themeColors,
  });

  const activeThemePalette = computed(
    () => themePalettePresets.find((item) => item.id === themePalette.value) || null,
  );

  const resolvedTheme = ref<ThemeMode>(resolveThemeMode(theme.value));

  // 特殊模式
  const grayMode = useStorage(STORAGE_KEYS.GRAY_MODE, false);
  const colorWeak = useStorage(STORAGE_KEYS.COLOR_WEAK, false);

  // 澳龙机器人 AI 模型配置：从后端数据库加载，不再存浏览器 localStorage
  const aiApiUrl = ref("");
  const aiApiKey = ref("");
  const aiModel = ref("");
  const aiConfigId = ref<string | null>(null);

  function setAiConfig(config: { id: string; apiUrl: string; apiKey: string; model: string } | null) {
    aiConfigId.value = config?.id ?? null;
    aiApiUrl.value = config?.apiUrl ?? "";
    aiApiKey.value = config?.apiKey ?? "";
    aiModel.value = config?.model ?? "";
  }

  /** 从数据库读取当前生效配置；数据库为空时把浏览器旧配置一次性迁移入库 */
  async function loadActiveAiConfig() {
    try {
      const { AolongAiAPI } = await import("@/api/ai");
      const { config } = await AolongAiAPI.getActiveModelConfig();
      if (config?.id) {
        setAiConfig(config);
        return config;
      }

      const legacyKey = localStorage.getItem("aolong_ai_api_key") || "";
      if (legacyKey) {
        const migrated = await AolongAiAPI.createModelConfig({
          name: "从浏览器本地配置迁移",
          apiUrl: localStorage.getItem("aolong_ai_api_url") || "https://api.deepseek.com/v1",
          apiKey: legacyKey,
          model: localStorage.getItem("aolong_ai_model") || "deepseek-chat",
        });
        localStorage.removeItem("aolong_ai_api_key");
        localStorage.removeItem("aolong_ai_api_url");
        localStorage.removeItem("aolong_ai_model");
        setAiConfig(migrated);
        return migrated;
      }

      setAiConfig(null);
      return null;
    } catch {
      return null;
    }
  }

  // 主题变化监听
  let stopWatchingSystemTheme: (() => void) | undefined;

  watch(
    theme,
    (value) => {
      stopWatchingSystemTheme?.();
      resolvedTheme.value = resolveThemeMode(value);

      if (value === ThemeMode.AUTO) {
        stopWatchingSystemTheme = watchSystemTheme((systemTheme) => {
          resolvedTheme.value = systemTheme;
        });
      } else {
        stopWatchingSystemTheme = undefined;
      }
    },
    { immediate: true },
  );

  watch(
    [resolvedTheme, themeColors],
    ([t, colors]) => {
      toggleDarkMode(t === ThemeMode.DARK);
      applyTheme(generateThemeColors(colors, t));
    },
    { immediate: true, deep: true },
  );

  watch(sidebarColorScheme, (v) => toggleSidebarColor(v === SidebarColor.CLASSIC_BLUE), {
    immediate: true,
  });

  // 灰色模式监听
  watch(
    grayMode,
    (v) => {
      document.documentElement.style.filter = v ? "grayscale(100%)" : "";
    },
    { immediate: true },
  );

  // 色弱模式监听
  watch(
    colorWeak,
    (v) => {
      document.documentElement.classList.toggle("color-weak", v);
    },
    { immediate: true },
  );

  /**
   * 应用一套主题调色板
   */
  function applyThemePalette(id: string) {
    const preset = themePalettePresets.find((item) => item.id === id);
    if (!preset) return;

    themePalette.value = preset.id;
    themeColors.value = { ...preset.colors };
  }

  /**
   * 更新单个主题色
   */
  function updateThemeColor(name: ThemeColorName, color: string) {
    if (!HEX_COLOR_RE.test(color)) return;

    themePalette.value = CUSTOM_THEME_PALETTE;
    themeColors.value = {
      ...themeColors.value,
      [name]: color,
    };
  }

  /**
   * 恢复默认设置
   */
  function resetSettings() {
    showTagsView.value = defaults.showTagsView;
    tagsViewStyle.value = defaults.tagsViewStyle;
    showAppLogo.value = defaults.showAppLogo;
    showWatermark.value = defaults.showWatermark;
    pageSwitchingAnimation.value = defaults.pageSwitchingAnimation;
    grayMode.value = false;
    colorWeak.value = false;
    sidebarColorScheme.value = defaults.sidebarColorScheme;
    layout.value = defaults.layout as LayoutMode;
    themePalette.value = defaults.themePalette;
    themeColors.value = { ...defaults.themeColors };
    theme.value = defaults.theme;
  }

  return {
    settingsVisible,
    showTagsView,
    tagsViewStyle,
    showAppLogo,
    showWatermark,
    pageSwitchingAnimation,
    grayMode,
    colorWeak,
    aiApiUrl,
    aiApiKey,
    aiModel,
    aiConfigId,
    setAiConfig,
    loadActiveAiConfig,
    sidebarColorScheme,
    layout,
    themePalette,
    themeColors,
    theme,
    resolvedTheme,
    activeThemePalette,
    applyThemePalette,
    updateThemeColor,
    resetSettings,
  };
});
