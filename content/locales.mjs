export const LOCALES = [
  { code: "en", name: "English", tag: "en", default: true },
  { code: "es", name: "Español", tag: "es" },
  { code: "pt", name: "Português", tag: "pt-BR" },
  { code: "fr", name: "Français", tag: "fr" },
  { code: "de", name: "Deutsch", tag: "de" },
  { code: "ru", name: "Русский", tag: "ru" },
  { code: "ja", name: "日本語", tag: "ja" },
  { code: "zh", name: "简体中文", tag: "zh-CN" },
];

export const DEFAULT_LOCALE = LOCALES.find((x) => x.default);
