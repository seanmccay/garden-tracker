export type ForecastPeriod = {
  startTime?: string;
  isDaytime?: boolean;
  temperature?: number;
  temperatureUnit?: string;
};

export type AlertFeature = {
  properties?: { event?: string; headline?: string; severity?: string };
};

export type WeatherDay = {
  date: string;
  highF: number | null;
  lowF: number | null;
  frost: boolean;
  heat: boolean;
  maxWindMph?: number | null;
  maxGustMph?: number | null;
  windRisk?: boolean;
};

export type WindHour = {
  at: string;
  windMph: number | null;
  gustMph: number | null;
  direction: string | null;
};

export type GridSample = { validTime?: string; value?: number | null };

export type WeatherAlert = { event: string; headline: string; severity: string };

function fahrenheit(temp: number, unit: string | undefined): number {
  if ((unit ?? "F").toUpperCase().startsWith("C")) return Math.round((temp * 9) / 5 + 32);
  return temp;
}

export function parseForecast(periods: ForecastPeriod[]): WeatherDay[] {
  const byDate = new Map<string, WeatherDay>();
  for (const period of periods) {
    if (!period.startTime || typeof period.temperature !== "number") continue;
    const date = period.startTime.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const day = byDate.get(date) ?? { date, highF: null, lowF: null, frost: false, heat: false };
    const temp = fahrenheit(period.temperature, period.temperatureUnit);
    if (period.isDaytime) day.highF = day.highF === null ? temp : Math.max(day.highF, temp);
    else day.lowF = day.lowF === null ? temp : Math.min(day.lowF, temp);
    byDate.set(date, day);
  }
  return [...byDate.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 7)
    .map((day) => ({
      ...day,
      frost: day.lowF !== null && day.lowF <= 36,
      heat: day.highF !== null && day.highF >= 85,
    }));
}

export function parseAlerts(features: AlertFeature[]): WeatherAlert[] {
  return features.slice(0, 8).map((feature) => ({
    event: feature.properties?.event ?? "Alert",
    headline: feature.properties?.headline ?? "",
    severity: feature.properties?.severity ?? "",
  }));
}

const CARDINALS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

export function kmhToMph(kmh: number): number {
  return Math.round(kmh * 0.621371);
}

export function parseWindMph(text: string | undefined): number | null {
  if (!text) return null;
  const nums = [...text.matchAll(/(\d+(?:\.\d+)?)/g)].map((match) => Number(match[1]));
  if (nums.length === 0 || nums.some((value) => !Number.isFinite(value))) return null;
  const value = Math.max(...nums);
  return /km\/h/i.test(text) ? kmhToMph(value) : Math.round(value);
}

export function degreesToCardinal(degrees: number): string {
  const turn = ((degrees % 360) + 360) % 360;
  return CARDINALS[Math.round(turn / 22.5) % 16] ?? "N";
}

function durationHours(duration: string): number {
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?$/.exec(duration);
  if (!match) return 1;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  return Math.max(1, hours + (minutes >= 30 ? 1 : 0));
}

export function gridHours(samples: GridSample[], toMph: boolean): Map<number, number> {
  const hours = new Map<number, number>();
  for (const sample of samples) {
    if (!sample.validTime || typeof sample.value !== "number") continue;
    const [start, duration] = sample.validTime.split("/");
    const startMs = Date.parse(start ?? "");
    if (!Number.isFinite(startMs)) continue;
    const value = toMph ? kmhToMph(sample.value) : sample.value;
    const count = durationHours(duration ?? "PT1H");
    for (let index = 0; index < count; index += 1) hours.set(startMs + index * 60 * 60 * 1000, value);
  }
  return hours;
}

export type HourlyWindPeriod = {
  startTime?: string;
  windSpeed?: string;
  windDirection?: string;
};

export function hourlyWind(periods: HourlyWindPeriod[], gusts: GridSample[], directions: GridSample[]): WindHour[] {
  const gustAt = gridHours(gusts, true);
  const directionAt = gridHours(directions, false);
  return periods.flatMap((period) => {
    if (!period.startTime) return [];
    const atMs = Date.parse(period.startTime);
    if (!Number.isFinite(atMs)) return [];
    const degrees = directionAt.get(atMs);
    const direction = period.windDirection?.trim() || (degrees === undefined ? null : degreesToCardinal(degrees));
    return [
      {
        at: period.startTime,
        windMph: parseWindMph(period.windSpeed),
        gustMph: gustAt.get(atMs) ?? null,
        direction,
      },
    ];
  });
}

export function dailyWind(days: WeatherDay[], hours: WindHour[]): WeatherDay[] {
  return days.map((day) => {
    const mine = hours.filter((hour) => hour.at.slice(0, 10) === day.date);
    const winds = mine.map((hour) => hour.windMph).filter((value): value is number => value !== null);
    const gusts = mine.map((hour) => hour.gustMph).filter((value): value is number => value !== null);
    return {
      ...day,
      maxWindMph: winds.length === 0 ? null : Math.max(...winds),
      maxGustMph: gusts.length === 0 ? null : Math.max(...gusts),
    };
  });
}

export function flagWind<T extends { maxGustMph?: number | null }>(days: T[], thresholdMph: number): (T & { windRisk: boolean })[] {
  return days.map((day) => ({
    ...day,
    windRisk: typeof day.maxGustMph === "number" && day.maxGustMph >= thresholdMph,
  }));
}

export function windAlerts(alerts: WeatherAlert[]): WeatherAlert[] {
  return alerts.filter((alert) => /wind advisory|high wind/i.test(alert.event));
}

export function weatherLine(days: WeatherDay[], alerts: WeatherAlert[]): string {
  const today = days[0];
  if (!today) return "";
  const high = today.highF === null ? "–" : `${today.highF}°`;
  const low = today.lowF === null ? "–" : `${today.lowF}°`;
  const parts = [`Today ${high}/${low}`];
  const frost = days.find((day) => day.frost);
  if (frost) parts.push(frost.date === today.date ? "frost risk" : `frost risk ${frost.date.slice(5)}`);
  const heat = days.find((day) => day.heat);
  if (heat) parts.push(heat.date === today.date ? "greenhouse heat" : `greenhouse heat ${heat.date.slice(5)}`);
  const wind = days.find((day) => day.windRisk);
  if (wind) parts.push(wind.date === today.date ? "wind risk" : `wind risk ${wind.date.slice(5)}`);
  const named = windAlerts(alerts)[0] ?? alerts[0];
  if (named) parts.push(named.event);
  return parts.join(" · ");
}
