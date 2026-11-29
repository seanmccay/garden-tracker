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
};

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
  if (alerts[0]) parts.push(alerts[0].event);
  return parts.join(" · ");
}
