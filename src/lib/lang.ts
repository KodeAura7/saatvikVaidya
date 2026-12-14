/** The visitor's language choice lives in a cookie so it works on static pages too. */
export const langCookie = "sv-lang";
export type Lang = "en" | "hi";

export function readLang(cookie: string): Lang {
  return new RegExp(`(?:^|;\\s*)${langCookie}=hi(?:;|$)`).test(cookie) ? "hi" : "en";
}

export function writeLang(lang: Lang): void {
  document.cookie = `${langCookie}=${lang}; path=/; max-age=31536000; samesite=lax`;
}
