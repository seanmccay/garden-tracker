type Field = { name: string; type: string; required?: boolean };

export type Endpoint = {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  summary: string;
  query?: Field[];
  body?: Field[];
};

export const endpoints: Endpoint[] = [
  { method: "GET", path: "/v1", summary: "This discovery document." },
  { method: "GET", path: "/v1/openapi.json", summary: "OpenAPI 3 description of the same API." },
  {
    method: "GET",
    path: "/v1/summary",
    summary: "One call: this week's tasks, active trays, latest tray temperature and heat warning, and what to sow or plant this month. Creates today's missing system tasks.",
    query: [{ name: "now", type: "number" }],
  },
  {
    method: "GET",
    path: "/v1/this-week",
    summary: "Week window, greenhouse cues, and tasks due today or later this week.",
    query: [
      { name: "now", type: "number" },
      { name: "from", type: "number" },
      { name: "to", type: "number" },
    ],
  },
  { method: "GET", path: "/v1/guide", summary: "Read-only reference: site, heat rules, month notes, sow reminders, and stored crops." },
  {
    method: "GET",
    path: "/v1/crops",
    summary: "Stored crops and planting windows.",
    query: [
      { name: "kind", type: "veggie|herb" },
      { name: "season", type: "earlySpring|spring|fall" },
    ],
  },
  { method: "GET", path: "/v1/crops/{slug}", summary: "One crop." },
  {
    method: "POST",
    path: "/v1/crops",
    summary: "Add a crop. The same slug returns the existing crop.",
    body: [
      { name: "slug", type: "string", required: true },
      { name: "name", type: "string", required: true },
      { name: "kind", type: "veggie|herb", required: true },
      { name: "seasons", type: "earlySpring|spring|fall[]", required: true },
      { name: "startSeeds", type: "string", required: true },
      { name: "plantOut", type: "string", required: true },
      { name: "startWhere", type: "string", required: true },
      { name: "soilTemp", type: "string", required: true },
      { name: "tip", type: "string", required: true },
      { name: "idempotencyKey", type: "string" },
    ],
  },
  {
    method: "PATCH",
    path: "/v1/crops/{slug}",
    summary: "Change a planting window or tip. The catalog seed will not overwrite an edited crop.",
    body: [
      { name: "name", type: "string" },
      { name: "kind", type: "veggie|herb" },
      { name: "seasons", type: "string[]" },
      { name: "startSeeds", type: "string" },
      { name: "plantOut", type: "string" },
      { name: "startWhere", type: "string" },
      { name: "soilTemp", type: "string" },
      { name: "tip", type: "string" },
    ],
  },
  { method: "DELETE", path: "/v1/crops/{slug}", summary: "Remove a crop that no packet or tray uses. A catalog crop comes back on the next seed." },
  {
    method: "GET",
    path: "/v1/packets",
    summary: "Seed packets.",
    query: [
      { name: "status", type: "in_stock|low|empty|used" },
      { name: "cropSlug", type: "string" },
    ],
  },
  { method: "GET", path: "/v1/packets/{id}", summary: "One packet." },
  {
    method: "POST",
    path: "/v1/packets",
    summary: "Add a packet. Send idempotencyKey to make a retry return the same packet.",
    body: [
      { name: "cropSlug", type: "string", required: true },
      { name: "quantity", type: "integer", required: true },
      { name: "variety", type: "string" },
      { name: "status", type: "in_stock|low|empty|used" },
      { name: "acquiredAt", type: "number" },
      { name: "expiresAt", type: "number" },
      { name: "notes", type: "string" },
      { name: "idempotencyKey", type: "string" },
    ],
  },
  {
    method: "PATCH",
    path: "/v1/packets/{id}",
    summary: "Change a packet. Null clears an optional field.",
    body: [
      { name: "cropSlug", type: "string" },
      { name: "quantity", type: "integer" },
      { name: "variety", type: "string|null" },
      { name: "status", type: "in_stock|low|empty|used" },
      { name: "acquiredAt", type: "number|null" },
      { name: "expiresAt", type: "number|null" },
      { name: "notes", type: "string|null" },
    ],
  },
  { method: "DELETE", path: "/v1/packets/{id}", summary: "Delete a packet." },
  {
    method: "GET",
    path: "/v1/trays",
    summary: "Trays. Finished trays (transplanted, failed) are hidden unless includeFinished=1.",
    query: [
      { name: "status", type: "sown|germinating|hardening|ready|transplanted|failed" },
      { name: "location", type: "indoor|greenhouse|outdoor" },
      { name: "cropSlug", type: "string" },
      { name: "includeFinished", type: "1" },
    ],
  },
  { method: "GET", path: "/v1/trays/{id}", summary: "One tray." },
  {
    method: "POST",
    path: "/v1/trays",
    summary: "Start a tray.",
    body: [
      { name: "name", type: "string", required: true },
      { name: "cropSlug", type: "string", required: true },
      { name: "location", type: "indoor|greenhouse|outdoor", required: true },
      { name: "plantedAt", type: "number", required: true },
      { name: "cellCount", type: "integer", required: true },
      { name: "packetId", type: "string" },
      { name: "sproutedCount", type: "integer" },
      { name: "status", type: "sown|germinating|hardening|ready|transplanted|failed" },
      { name: "notes", type: "string" },
      { name: "idempotencyKey", type: "string" },
    ],
  },
  {
    method: "PATCH",
    path: "/v1/trays/{id}",
    summary: "Update a tray. Transplanted and failed trays leave the default list.",
    body: [
      { name: "name", type: "string" },
      { name: "cropSlug", type: "string" },
      { name: "location", type: "indoor|greenhouse|outdoor" },
      { name: "plantedAt", type: "number" },
      { name: "cellCount", type: "integer" },
      { name: "packetId", type: "string|null" },
      { name: "sproutedCount", type: "integer|null" },
      { name: "status", type: "sown|germinating|hardening|ready|transplanted|failed" },
      { name: "notes", type: "string|null" },
    ],
  },
  { method: "DELETE", path: "/v1/trays/{id}", summary: "Delete a tray." },
  {
    method: "GET",
    path: "/v1/tasks",
    summary: "Tasks, including tray-temperature logs (type log_temp).",
    query: [
      { name: "status", type: "open|done|skipped" },
      { name: "type", type: "unzip|shade|frost_zip|sow|transplant|water|harden|harvest|log_temp|other" },
      { name: "cropSlug", type: "string" },
      { name: "from", type: "number" },
      { name: "to", type: "number" },
    ],
  },
  { method: "GET", path: "/v1/tasks/{id}", summary: "One task." },
  {
    method: "POST",
    path: "/v1/tasks",
    summary: "Create a task. source is sprout. A log_temp task is stored done, with tempF.",
    body: [
      { name: "type", type: "string", required: true },
      { name: "title", type: "string", required: true },
      { name: "dueAt", type: "number", required: true },
      { name: "cropSlug", type: "string" },
      { name: "trayId", type: "string" },
      { name: "packetId", type: "string" },
      { name: "notes", type: "string" },
      { name: "tempF", type: "number" },
      { name: "idempotencyKey", type: "string" },
    ],
  },
  {
    method: "PATCH",
    path: "/v1/tasks/{id}",
    summary: "Update a task. status done or skipped sets completedAt; open clears it.",
    body: [
      { name: "type", type: "string" },
      { name: "title", type: "string" },
      { name: "dueAt", type: "number" },
      { name: "status", type: "open|done|skipped" },
      { name: "cropSlug", type: "string|null" },
      { name: "trayId", type: "string|null" },
      { name: "packetId", type: "string|null" },
      { name: "notes", type: "string|null" },
      { name: "tempF", type: "number|null" },
    ],
  },
  { method: "DELETE", path: "/v1/tasks/{id}", summary: "Delete a task." },
  { method: "GET", path: "/v1/checklist", summary: "Greenhouse setup checklist." },
  { method: "GET", path: "/v1/checklist/{key}", summary: "One checklist item." },
  {
    method: "POST",
    path: "/v1/checklist",
    summary: "Add a setup item. The same key returns the existing item.",
    body: [
      { name: "key", type: "string", required: true },
      { name: "title", type: "string", required: true },
      { name: "done", type: "boolean" },
      { name: "sort", type: "number" },
    ],
  },
  {
    method: "PATCH",
    path: "/v1/checklist/{key}",
    summary: "Check an item off, or rename it. Renaming marks it edited so seed keeps the new title.",
    body: [
      { name: "done", type: "boolean" },
      { name: "title", type: "string" },
      { name: "sort", type: "number" },
    ],
  },
  { method: "DELETE", path: "/v1/checklist/{key}", summary: "Remove an item. A catalog key is restored the next time the app seeds." },
];

export function discovery() {
  return {
    service: "Shelby's Garden",
    auth: "Authorization: Bearer $SPROUT_API_TOKEN",
    baseUrl: "https://fine-gnat-433.convex.site",
    timeZone: "America/Chicago",
    times: "unix milliseconds",
    idempotency: "On POST, idempotencyKey (max 200 characters) makes a retry return the first record with replayed: true.",
    summary: "GET /v1/summary",
    openapi: "GET /v1/openapi.json",
    errors: {
      "400": "{ error, field? }",
      "401": "{ error: \"unauthorized\" }",
      "404": "{ error, field? }",
      "409": "{ error, field? }",
    },
    endpoints,
  };
}

export function openApi() {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const endpoint of endpoints) {
    const item = (paths[endpoint.path] ??= {});
    item[endpoint.method.toLowerCase()] = {
      summary: endpoint.summary,
      parameters: (endpoint.query ?? []).map((field) => ({
        name: field.name,
        in: "query",
        required: field.required === true,
        schema: { type: field.type.includes("number") || field.type === "integer" ? "number" : "string" },
      })),
      ...(endpoint.body
        ? {
            requestBody: {
              required: endpoint.body.some((field) => field.required),
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    required: endpoint.body.filter((field) => field.required).map((field) => field.name),
                    properties: Object.fromEntries(endpoint.body.map((field) => [field.name, { type: "string", description: field.type }])),
                  },
                },
              },
            },
          }
        : {}),
      responses: {
        "200": { description: "JSON body" },
        "400": { description: "Validation error. Body is { error, field? }." },
        "401": { description: "Missing or wrong bearer token." },
        "404": { description: "Unknown id, slug, or key." },
      },
    };
  }
  return {
    openapi: "3.0.3",
    info: { title: "Shelby's Garden", version: "1" },
    servers: [{ url: "https://fine-gnat-433.convex.site" }],
    components: {
      securitySchemes: { bearer: { type: "http", scheme: "bearer" } },
    },
    security: [{ bearer: [] }],
    paths,
  };
}
