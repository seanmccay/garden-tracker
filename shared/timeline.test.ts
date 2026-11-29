import { describe, expect, it } from "vitest";
import { CROPS } from "./catalog";
import { monthCovers, plantingBars, todayPercent, undatedWindow } from "./timeline";
import { chicagoTime } from "./time";

const bySlug = Object.fromEntries(CROPS.map((crop) => [crop.slug, plantingBars(crop)]));

describe("planting timeline", () => {
  it("reads the dated windows already written on each crop", () => {
    expect(bySlug.tomato).toEqual([
      { kind: "indoor", left: 3.8, width: 12.9 },
      { kind: "transplant", left: 16.7, width: 12.5 },
      { kind: "transplant", left: 50, width: 16.7 },
    ]);
    expect(bySlug.pepper.map((bar) => bar.kind)).toEqual(["indoor", "transplant", "transplant"]);
    expect(bySlug.lettuce.every((bar) => bar.kind === "direct")).toBe(true);
    expect(bySlug.cucumber.every((bar) => bar.kind === "direct")).toBe(true);
    expect(bySlug.basil[0].kind).toBe("indoor");
    expect(bySlug.strawberry).toEqual([{ kind: "transplant", left: 75, width: 16.7 }]);
    expect(bySlug.okra).toEqual([{ kind: "direct", left: 25, width: 33.3 }]);
  });

  it("does not invent months for a season that has no dates", () => {
    expect(plantingBars(CROPS.find((crop) => crop.slug === "rosemary")!)).toEqual([]);
    expect(undatedWindow(CROPS.find((crop) => crop.slug === "thyme")!)).toBe("Spring or fall");
    expect(CROPS.every((crop) => plantingBars(crop).every((bar) => bar.kind !== "indoor" || crop.startSeeds.toLowerCase().includes("indoor")))).toBe(true);
  });

  it("places today on the November column", () => {
    expect(todayPercent(chicagoTime(2026, 11, 28, 12))).toBe(91);
  });

  it("maps the written month ranges onto calendar months", () => {
    expect(monthCovers("Dec–Jan")).toEqual([12, 1]);
    expect(monthCovers("February")).toEqual([2]);
    expect(monthCovers("Mar–Apr")).toEqual([3, 4]);
    expect(monthCovers("May–Jul")).toEqual([5, 6, 7]);
    expect(monthCovers("Aug–Nov")).toEqual([8, 9, 10, 11]);
  });
});
