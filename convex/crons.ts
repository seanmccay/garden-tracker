import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.daily("morning cues", { hourUTC: 12, minuteUTC: 30 }, internal.week.ensureInternal, {});

crons.hourly("weather", { minuteUTC: 10 }, internal.weather.refresh, {});

crons.weekly(
  "planting windows",
  { dayOfWeek: "monday", hourUTC: 13, minuteUTC: 0 },
  internal.week.ensureInternal,
  {},
);

export default crons;
