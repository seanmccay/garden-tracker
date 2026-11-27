import { defineApp } from "convex/server";
import { v } from "convex/values";

const app = defineApp({
  env: {
    SPROUT_API_TOKEN: v.string(),
  },
});

export default app;
