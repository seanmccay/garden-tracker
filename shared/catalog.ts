// Bee Cave to Marble Falls, western Travis and Burnet County, Zone 8b/9a.
// Last spring frost: about mid-March. First fall frost: about mid-to-late November.
// Two windows: a spring round, then a gentler fall round.
// Dates follow the January 2025 Travis County AgriLife vegetable guide.

export type Season = "earlySpring" | "spring" | "fall";
export type CropKind = "veggie" | "herb";

export type Crop = {
  slug: string;
  name: string;
  kind: CropKind;
  seasons: Season[];
  startSeeds: string;
  plantOut: string;
  startWhere: string;
  soilTemp: string;
  tip: string;
  depth?: string;
  germTemp?: string;
  daysToGerminate?: number;
  weeksIndoors?: string;
};

export type ChecklistSeed = {
  key: string;
  title: string;
  sort: number;
};

export type Rule = {
  id: string;
  title: string;
  detail: string;
};

export type MonthPlan = {
  lead: string;
  title: string;
  detail: string;
};

export type Reminder = {
  slug: string;
  type: "sow" | "transplant";
  month: number;
  day: number;
  title: string;
};

export const SITE =
  "Bee Cave to Marble Falls, western Travis and Burnet County, Zone 8b/9a. Last spring frost about mid-March. First fall frost about mid-to-late November. A spring round, then a gentler fall round.";

export const CROPS: Crop[] = [
  {
    slug: "tomato",
    name: "Tomato",
    kind: "veggie",
    seasons: ["earlySpring", "spring", "fall"],
    startSeeds: "Mid-Jan–Feb, indoors",
    plantOut: "Mar–mid-Apr; Jul–Aug",
    startWhere: "Indoors on a heat mat, then harden in a vented pop-up",
    soilTemp: "60–85°F",
    tip: "Skip the zipped pop-up for February starts; use a kitchen heat mat, then harden plants on mild March days with the doors unzipped.",
  },
  {
    slug: "pepper",
    name: "Pepper",
    kind: "veggie",
    seasons: ["earlySpring", "spring", "fall"],
    startSeeds: "Mid-Jan–Feb, indoors",
    plantOut: "Mid-Mar–May; Jul–early Aug",
    startWhere: "Indoors on a heat mat",
    soilTemp: "65–75°F",
    tip: "Peppers are slower than tomatoes, so start them in January and leave the heat mat on until they sprout.",
  },
  {
    slug: "lettuce",
    name: "Lettuce and salad greens",
    kind: "veggie",
    seasons: ["earlySpring", "spring", "fall"],
    startSeeds: "Usually sow in place",
    plantOut: "Mid-Jan–early Mar; Oct–Nov",
    startWhere: "Direct sow, or trays in a vented, shaded pop-up",
    soilTemp: "60–75°F",
    tip: "Sow a short row every two weeks in the cool months, and skip any day the greenhouse already feels hot to the touch.",
  },
  {
    slug: "spinach",
    name: "Spinach",
    kind: "veggie",
    seasons: ["earlySpring", "fall"],
    startSeeds: "Sow in place",
    plantOut: "Mid-Jan–mid-Feb; Oct–Nov",
    startWhere: "Direct sow outside",
    soilTemp: "65–75°F",
    tip: "This is a January and fall crop, not a May one; it often fails once soil climbs past about 85°F.",
  },
  {
    slug: "summer_squash",
    name: "Summer squash and zucchini",
    kind: "veggie",
    seasons: ["spring", "fall"],
    startSeeds: "Usually sow in place",
    plantOut: "Mar–Apr; mid-Aug–early Sep",
    startWhere: "Direct sow outside",
    soilTemp: "70–95°F",
    tip: "One or two plants are plenty; sow in the ground once nights stay above about 60°F.",
  },
  {
    slug: "cucumber",
    name: "Cucumber",
    kind: "veggie",
    seasons: ["spring", "fall"],
    startSeeds: "Optional 2–3 weeks indoors",
    weeksIndoors: "2–3",
    plantOut: "Mar–May; mid-Aug–early Sep",
    startWhere: "Direct sow, or a short start in trays",
    soilTemp: "65–95°F",
    tip: "Sow in a sunny bed in March or August; a trellis saves space and makes picking faster.",
  },
  {
    slug: "bush_beans",
    name: "Bush beans",
    kind: "veggie",
    seasons: ["spring", "fall"],
    startSeeds: "Sow in place",
    plantOut: "Mar–Apr; Aug–Sep",
    startWhere: "Direct sow outside",
    soilTemp: "60–85°F",
    tip: "Sow straight in the soil in March or August; no trays and no greenhouse needed.",
  },
  {
    slug: "radish",
    name: "Radish",
    kind: "veggie",
    seasons: ["earlySpring", "spring", "fall"],
    startSeeds: "Sow in place",
    plantOut: "Mid-Jan–Mar; mid-Sep–Nov",
    startWhere: "Direct sow outside",
    soilTemp: "65–85°F",
    tip: "Sow a short row, harvest in about 3–4 weeks, and sow again; a perfect busy-day crop.",
  },
  {
    slug: "okra",
    name: "Okra",
    kind: "veggie",
    seasons: ["spring"],
    startSeeds: "Sow in place",
    plantOut: "Apr–Jul",
    startWhere: "Direct sow outside",
    soilTemp: "85–95°F",
    tip: "Wait until April heat; okra loves what tomatoes hate and will carry the garden through summer.",
  },
  {
    slug: "carrot",
    name: "Carrot",
    kind: "veggie",
    seasons: ["earlySpring", "fall"],
    startSeeds: "Sow in place",
    plantOut: "Mid-Jan–Feb; mid-Sep–mid-Nov",
    startWhere: "Direct sow outside",
    soilTemp: "65–85°F",
    tip: "Sow where they will grow and keep the surface barely moist; carrots do not like being moved.",
  },
  {
    slug: "strawberry",
    name: "Strawberry",
    kind: "veggie",
    seasons: ["fall"],
    startSeeds: "Don't start from seed",
    plantOut: "Oct–Nov",
    startWhere: "Buy transplants",
    soilTemp: "Transplants",
    tip: "Tuck starter plants in during October or November; the payoff is fruit the following spring.",
  },
  {
    slug: "basil",
    name: "Basil",
    kind: "herb",
    seasons: ["earlySpring", "spring"],
    startSeeds: "Feb–Mar, indoors",
    plantOut: "Mid-Mar–May",
    startWhere: "Indoors, then transplant after frost",
    soilTemp: "70–80°F",
    tip: "Start a few seeds indoors in February, then plant them beside the tomatoes after mid-March.",
  },
  {
    slug: "cilantro",
    name: "Cilantro",
    kind: "herb",
    seasons: ["earlySpring", "fall"],
    startSeeds: "Sow in place",
    plantOut: "Mid-Jan–Mar; Sep–Nov",
    startWhere: "Direct sow outside",
    soilTemp: "55–70°F",
    tip: "Sow in fall or January and harvest often; it bolts once the heat arrives, and that is normal.",
  },
  {
    slug: "dill",
    name: "Dill",
    kind: "herb",
    seasons: ["earlySpring", "fall"],
    startSeeds: "Sow in place",
    plantOut: "Mid-Jan–Mar; Sep–Nov",
    startWhere: "Direct sow outside",
    soilTemp: "60–70°F",
    tip: "Sow it where you want it; dill does not love being moved, and fall is the easier round.",
  },
  {
    slug: "rosemary",
    name: "Rosemary",
    kind: "herb",
    seasons: ["spring", "fall"],
    startSeeds: "Don't start from seed",
    plantOut: "Spring or fall",
    startWhere: "Buy a transplant",
    soilTemp: "Transplants",
    tip: "Buy one sturdy plant, give it sharp drainage, and it will live for years in this zone.",
  },
  {
    slug: "thyme",
    name: "Thyme",
    kind: "herb",
    seasons: ["spring", "fall"],
    startSeeds: "Don't start from seed",
    plantOut: "Spring or fall",
    startWhere: "Buy a transplant",
    soilTemp: "Transplants",
    tip: "Tuck a small plant at the bed edge or in a pot; once it is settled, it asks for very little.",
  },
];

export const CHECKLIST: ChecklistSeed[] = [
  { key: "thermometer", title: "Digital min/max thermometer, hung at seedling height", sort: 1 },
  { key: "shade_cloth", title: "40% shade cloth large enough for the roof and west side, plus clips", sort: 2 },
  { key: "seed_mix", title: "A bag of seed-starting mix, not garden soil", sort: 3 },
  { key: "heat_mat", title: "A seedling heat mat for January and February indoor starts", sort: 4 },
  { key: "watering", title: "A spray bottle or a watering can with a gentle rose", sort: 5 },
];

export const RULES: Rule[] = [
  {
    id: "1",
    title: "Morning sun, afternoon shade",
    detail: "Give the pop-up morning sun and afternoon shade (or high filtered shade). All-day Hill Country sun is what overheats it.",
  },
  {
    id: "2",
    title: "Unzip every sunny morning",
    detail: "Unzip every sunny morning, even in January. Zip only on frost nights or cold, wet days.",
  },
  {
    id: "3",
    title: "Shade cloth on the outside",
    detail: "Clip 30–50% shade cloth on the outside (40% default; 30% tomatoes/peppers, 50% seedlings and greens). Leave it on from late March through September.",
  },
  {
    id: "4",
    title: "Trust a thermometer at tray height",
    detail: "Trust a thermometer at tray height, not the outdoor air. Aim 65–80°F for most seeds. At 85°F add shade and open more; at 100°F move trays out.",
  },
  {
    id: "5",
    title: "Keep the mix barely damp",
    detail: "Seed-starting mix, barely damp (wrung-out sponge), water in the morning. A closed wet pop-up invites damping-off.",
  },
];

export const MONTHS: MonthPlan[] = [
  {
    lead: "Dec–Jan",
    title: "Prep and cool-season sowing",
    detail:
      "Clean the pop-up, hang the thermometer, and clip on shade cloth so a January sun cannot surprise you. Sow lettuce, spinach, carrots, radishes, cilantro, and dill. In mid-January, start tomato and pepper seed indoors on a heat mat, not in a zipped greenhouse.",
  },
  {
    lead: "February",
    title: "Warm-season starts, then harden off",
    detail:
      "Keep those tomato, pepper, and basil starts on the heat mat. Finish cool-season sowings early in the month. On mild days, harden seedlings in the unzipped, shaded pop-up, and zip or bring them in only on frost nights.",
  },
  {
    lead: "Mar–Apr",
    title: "Transplant and keep it vented",
    detail:
      "After mid-March, once a freeze is not in the forecast, transplant tomatoes, peppers, and basil. Direct-sow beans, squash, and cucumbers, then okra in April. From late March on, leave the shade cloth on and the doors unzipped whenever the sun is out.",
  },
  {
    lead: "May–Jul",
    title: "Beat the heat, then start the second round",
    detail:
      "Harvest what you can and give tomatoes and peppers afternoon shade. Okra and basil can keep going. In June, start a second round of tomato seed indoors if you want July transplants. The pop-up is usually too hot for seed starting now unless it is fully open and well shaded.",
  },
  {
    lead: "Aug–Nov",
    title: "The gentler fall garden",
    detail:
      "Sow a last round of beans, cucumbers, and squash in August, then shift to lettuce, spinach, carrots, radishes, cilantro, and dill. Set out strawberry plants in October or November, and keep a cover ready for the first frost in mid-to-late November.",
  },
];

export const REMINDERS: Reminder[] = [
  { slug: "tomato", type: "sow", month: 1, day: 15, title: "Start tomato seeds on the heat mat" },
  { slug: "pepper", type: "sow", month: 1, day: 15, title: "Start pepper seeds on the heat mat" },
  { slug: "lettuce", type: "sow", month: 1, day: 15, title: "Sow a short row of lettuce" },
  { slug: "spinach", type: "sow", month: 1, day: 15, title: "Sow spinach outside" },
  { slug: "radish", type: "sow", month: 1, day: 15, title: "Sow a short row of radishes" },
  { slug: "carrot", type: "sow", month: 1, day: 15, title: "Sow carrots where they will grow" },
  { slug: "cilantro", type: "sow", month: 1, day: 15, title: "Sow cilantro outside" },
  { slug: "dill", type: "sow", month: 1, day: 15, title: "Sow dill where you want it" },
  { slug: "basil", type: "sow", month: 2, day: 1, title: "Start basil seeds indoors" },
  { slug: "tomato", type: "transplant", month: 3, day: 15, title: "Transplant tomatoes after the last frost" },
  { slug: "pepper", type: "transplant", month: 3, day: 15, title: "Transplant peppers after the last frost" },
  { slug: "basil", type: "transplant", month: 3, day: 15, title: "Plant basil beside the tomatoes" },
  { slug: "bush_beans", type: "sow", month: 3, day: 15, title: "Sow bush beans in the soil" },
  { slug: "summer_squash", type: "sow", month: 3, day: 15, title: "Sow summer squash once nights stay warm" },
  { slug: "cucumber", type: "sow", month: 3, day: 15, title: "Sow cucumbers in a sunny bed" },
  { slug: "okra", type: "sow", month: 4, day: 1, title: "Sow okra once the soil is hot" },
  { slug: "bush_beans", type: "sow", month: 8, day: 15, title: "Sow a fall round of bush beans" },
  { slug: "summer_squash", type: "sow", month: 8, day: 15, title: "Sow a fall round of squash" },
  { slug: "cucumber", type: "sow", month: 8, day: 15, title: "Sow a fall round of cucumbers" },
  { slug: "carrot", type: "sow", month: 9, day: 15, title: "Sow fall carrots" },
  { slug: "radish", type: "sow", month: 9, day: 15, title: "Sow fall radishes" },
  { slug: "cilantro", type: "sow", month: 9, day: 15, title: "Sow fall cilantro" },
  { slug: "dill", type: "sow", month: 9, day: 15, title: "Sow fall dill" },
  { slug: "lettuce", type: "sow", month: 10, day: 1, title: "Sow fall lettuce" },
  { slug: "spinach", type: "sow", month: 10, day: 1, title: "Sow fall spinach" },
  { slug: "strawberry", type: "transplant", month: 10, day: 1, title: "Set out strawberry plants" },
];

export function cropBySlug(slug: string): Crop | undefined {
  return CROPS.find((crop) => crop.slug === slug);
}

export function knownCrop(slug: string): boolean {
  return cropBySlug(slug) !== undefined;
}
