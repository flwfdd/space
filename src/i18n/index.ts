export const LOCALES = ["zh-CN", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "zh-CN";

export type Localized<T> = T | { zh: T; en?: T };

export function getLocale(value?: string): Locale {
  return value === "en" ? "en" : DEFAULT_LOCALE;
}

export function getClientLocale(): Locale {
  return getLocale(document.documentElement.lang);
}

export function resolveLocalized<T>(value: Localized<T>, lang: Locale): T;
export function resolveLocalized<T>(value: Localized<T> | undefined, lang: Locale): T | undefined;
export function resolveLocalized<T>(value: Localized<T> | undefined, lang: Locale): T | undefined {
  if (value == null || typeof value !== "object" || Array.isArray(value) || !("zh" in value || "en" in value)) {
    return value as T | undefined;
  }
  const dict = value as { zh: T; en?: T };
  return lang === "en" ? (dict.en ?? dict.zh) : dict.zh;
}

export function stripLocalePrefix(pathname: string): string {
  const stripped = pathname.replace(/^\/en(?=\/|$)/, "");
  return stripped || "/";
}

export function localePath(lang: Locale, path: string): string {
  if (/^(?:https?:|mailto:|#)/.test(path)) return path;
  const clean = path.startsWith("/") ? path : `/${path}`;
  if (lang === DEFAULT_LOCALE) return clean;
  return clean === "/" ? `/${lang}/` : `/${lang}${clean}`;
}

export function switchLocalePath(pathname: string, target: Locale): string {
  return localePath(target, stripLocalePrefix(pathname));
}
