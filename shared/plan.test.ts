import { expect, test } from "vitest";
import { CROPS } from "./catalog";
import { dailyWind, degreesToCardinal, flagWind, hourlyWind, kmhToMph, parseForecast, parseWindMph, weatherLine, windAlerts } from "./nws";
import { planPacket, upcomingStarts } from "./plan";

const JAN_1 = Date.parse("2026-01-01T15:00:00.000Z");

test("a tomato packet starts indoors on the mid-January window", () => {
  const tomato = CROPS.find((crop) => crop.slug === "tomato");
  const plan = planPacket({ id: "p1", cropSlug: "tomato", status: "in_stock", variety: "Cherokee Purple" }, tomato, JAN_1);
  expect(plan).toMatchObject({
    method: "indoor",
    depth: null,
    germTemp: null,
    daysToGerminate: null,
    weeksIndoors: null,
  });
  expect(plan?.missing).toEqual(["depth", "germTemp", "daysToGerminate", "weeksIndoors"]);
  expect(plan?.startAt).toBe(Date.parse("2026-01-15T06:00:00.000Z"));
  expect(plan?.steps.join(" ")).toContain("Sowing depth is not filled in.");
});

test("cucumber keeps the optional indoor weeks already written in the guide", () => {
  const cucumber = CROPS.find((crop) => crop.slug === "cucumber");
  const plan = planPacket({ id: "p2", cropSlug: "cucumber", status: "low" }, cucumber, JAN_1);
  expect(plan?.method).toBe("direct");
  expect(plan?.weeksIndoors).toBe("2–3");
  expect(plan?.missing).not.toContain("weeksIndoors");
  expect(plan?.steps.join(" ")).toContain("2–3");
});

test("an empty packet is not a start", () => {
  const tomato = CROPS.find((crop) => crop.slug === "tomato");
  expect(planPacket({ id: "p3", cropSlug: "tomato", status: "empty" }, tomato, JAN_1)).toBeNull();
});

test("the next two weeks omit a start that is still a month away", () => {
  const tomato = CROPS.find((crop) => crop.slug === "tomato");
  const plan = planPacket({ id: "p1", cropSlug: "tomato", status: "in_stock" }, tomato, JAN_1);
  expect(upcomingStarts(plan ? [plan] : [], Date.parse("2025-12-01T15:00:00.000Z"))).toEqual([]);
});

test("a night at 35°F is a frost risk and 85°F is greenhouse heat", () => {
  const days = parseForecast([
    { startTime: "2026-11-29T15:00:00-06:00", isDaytime: true, temperature: 63, temperatureUnit: "F" },
    { startTime: "2026-11-29T18:00:00-06:00", isDaytime: false, temperature: 35, temperatureUnit: "F" },
    { startTime: "2026-11-30T06:00:00-06:00", isDaytime: true, temperature: 85, temperatureUnit: "F" },
    { startTime: "2026-11-30T18:00:00-06:00", isDaytime: false, temperature: 50, temperatureUnit: "F" },
  ]);
  expect(days[0]).toMatchObject({ date: "2026-11-29", highF: 63, lowF: 35, frost: true, heat: false });
  expect(days[1]).toMatchObject({ highF: 85, lowF: 50, frost: false, heat: true });
  expect(weatherLine(days, [])).toBe("Today 63°/35° · frost risk · greenhouse heat 11-30");
});

test("hourly wind uses the forecast direction and grid gusts in mph", () => {
  expect(parseWindMph("5 to 10 mph")).toBe(10);
  expect(kmhToMph(35.188)).toBe(22);
  expect(degreesToCardinal(320)).toBe("NW");
  const hours = hourlyWind(
    [
      { startTime: "2026-11-29T15:00:00-06:00", windSpeed: "10 mph", windDirection: "NNW" },
      { startTime: "2026-11-29T16:00:00-06:00", windSpeed: "12 mph", windDirection: "N" },
    ],
    [
      { validTime: "2026-11-29T21:00:00+00:00/PT2H", value: 40.2336 },
    ],
    [{ validTime: "2026-11-29T21:00:00+00:00/PT1H", value: 330 }],
  );
  expect(hours[0]).toMatchObject({ windMph: 10, gustMph: 25, direction: "NNW" });
  expect(hours[1]).toMatchObject({ windMph: 12, gustMph: 25, direction: "N" });
  const days = flagWind(dailyWind([{ date: "2026-11-29", highF: 63, lowF: 35, frost: true, heat: false }], hours), 25);
  expect(days[0]).toMatchObject({ maxWindMph: 12, maxGustMph: 25, windRisk: true });
  expect(flagWind(days, 26)[0]?.windRisk).toBe(false);
  expect(windAlerts([{ event: "Wind Advisory", headline: "", severity: "Moderate" }, { event: "High Wind Warning", headline: "", severity: "Severe" }, { event: "Frost Advisory", headline: "", severity: "Minor" }])).toHaveLength(2);
  expect(weatherLine(days, [{ event: "Wind Advisory", headline: "", severity: "Moderate" }])).toContain("wind risk");
});
