export type Source =
  | "loadGarden"
  | "blank"
  | "setCue"
  | "setStatus"
  | "addTask"
  | "logTemp"
  | "savePacket"
  | "removePacket"
  | "saveTray"
  | "removeTray"
  | "setCheck";

export type Reply = { ok: boolean; error: string };

export type Cue = {
  key: string;
  state: string;
  title: string;
  detail: string;
  taskId: string;
  visible: boolean;
};

export type Task = {
  id: string;
  title: string;
  subtitle: string;
  dueLabel: string;
  status: string;
};

export type Week = {
  subtitle: string;
  tempLabel: string;
  tempHint: string;
  canLog: boolean;
  cues: Cue[];
  today: Task[];
  upcoming: Task[];
};

export type Packet = {
  id: string;
  cropSlug: string;
  cropName: string;
  title: string;
  subtitle: string;
  status: string;
  statusLabel: string;
  quantity: number;
  variety: string;
  notes: string;
};

export type Tray = {
  id: string;
  name: string;
  cropSlug: string;
  cropName: string;
  location: string;
  locationLabel: string;
  status: string;
  statusLabel: string;
  cellCount: number;
  sproutedCount: number;
  plantedLabel: string;
  notes: string;
};

export type Crop = {
  slug: string;
  name: string;
  kind: string;
  seasons: string[];
  seasonLabel: string;
  startSeeds: string;
  plantOut: string;
  startWhere: string;
  soilTemp: string;
  tip: string;
};

export type CheckItem = { key: string; title: string; done: boolean; sort: number };
export type Rule = { id: string; title: string; detail: string };
export type Month = { lead: string; title: string; detail: string };

export type Guide = {
  site: string;
  checklist: CheckItem[];
  rules: Rule[];
  crops: Crop[];
  months: Month[];
};

export type Snapshot = {
  week: Week;
  packets: Packet[];
  trays: Tray[];
  guide: Guide;
};

export type Args = {
  loadGarden: [number];
  blank: [];
  setCue: [string, boolean, number];
  setStatus: [string, string, number];
  addTask: [string, number];
  logTemp: [number, number];
  savePacket: [string, string, string, number, string, string];
  removePacket: [string];
  saveTray: [string, string, string, string, string, number, number, string, number];
  removeTray: [string];
  setCheck: [string, boolean];
};

export type Result = {
  loadGarden: Snapshot;
  blank: Snapshot;
  setCue: Reply;
  setStatus: Reply;
  addTask: Reply;
  logTemp: Reply;
  savePacket: Reply;
  removePacket: Reply;
  saveTray: Reply;
  removeTray: Reply;
  setCheck: Reply;
};

export type Store = unknown;
export type Storage = unknown;
export type Native = unknown;

export type Sources = {
  [S in Source]: (args: Args[S], store: Store, storage: Storage, native: Native) => Result[S] | Promise<Result[S]>;
};

export type Answer = <S extends Source>(
  source: S,
  args: Args[S],
  store: Store,
  storage: Storage,
  native: Native,
) => Result[S] | Promise<Result[S]>;
