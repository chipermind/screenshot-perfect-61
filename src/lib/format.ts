const TZ = "America/Recife";

function dtf(opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, ...opts });
}
const TIME_S = dtf({ hour: "2-digit", minute: "2-digit", second: "2-digit" });
const TIME_M = dtf({ hour: "2-digit", minute: "2-digit" });
const DATE = dtf({ day: "2-digit", month: "2-digit", year: "numeric" });
const DATE_SHORT = dtf({ day: "2-digit", month: "2-digit" });
const WEEKDAY = dtf({ weekday: "long" });
const HOUR = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hour12: false });

export const fmtTime = (ms: number, seconds = true): string =>
  (seconds ? TIME_S : TIME_M).format(ms);
export const fmtDate = (ms: number): string => DATE.format(ms);
export const fmtDateShort = (ms: number): string => DATE_SHORT.format(ms);
export const fmtDateTime = (ms: number): string => `${DATE.format(ms)} ${TIME_S.format(ms)}`;
export const fmtWeekday = (ms: number): string => WEEKDAY.format(ms);
export const hourOf = (ms: number): number => Number(HOUR.format(ms)) % 24;
export const isNight = (ms: number): boolean => {
  const h = hourOf(ms);
  return h >= 18 || h < 6;
};

export const fmtBRL = (v: number, decimals = 2): string =>
  v.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
export const fmtNum = (v: number, decimals = 0): string =>
  v.toLocaleString("pt-BR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
export const fmtPct = (v: number, decimals = 1): string => `${fmtNum(v * 100, decimals)}%`;
export const fmtTemp = (v: number): string => `${fmtNum(v, 1).replace("-", "−")} °C`;

export function relTime(fromMs: number, nowMs: number): string {
  const s = Math.max(0, Math.round((nowMs - fromMs) / 1000));
  if (s < 60) return `há ${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h} h`;
  return `${fmtDateShort(fromMs)} ${fmtTime(fromMs, false)}`;
}
