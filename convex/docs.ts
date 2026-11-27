import type { Doc } from "./_generated/dataModel";
import type { PlainTask } from "../shared/garden";

export function plainTask(doc: Doc<"tasks">): PlainTask {
  return {
    id: doc._id,
    type: doc.type,
    title: doc.title,
    dueAt: doc.dueAt,
    cropSlug: doc.cropSlug ?? null,
    trayId: doc.trayId ?? null,
    packetId: doc.packetId ?? null,
    status: doc.status,
    source: doc.source,
    notes: doc.notes ?? null,
    tempF: doc.tempF ?? null,
    completedAt: doc.completedAt ?? null,
  };
}

export function packetJson(doc: Doc<"packets">) {
  return {
    id: doc._id,
    cropSlug: doc.cropSlug,
    variety: doc.variety ?? null,
    quantity: doc.quantity,
    acquiredAt: doc.acquiredAt ?? null,
    expiresAt: doc.expiresAt ?? null,
    status: doc.status,
    notes: doc.notes ?? null,
  };
}

export function trayJson(doc: Doc<"trays">) {
  return {
    id: doc._id,
    name: doc.name,
    cropSlug: doc.cropSlug,
    packetId: doc.packetId ?? null,
    location: doc.location,
    plantedAt: doc.plantedAt,
    cellCount: doc.cellCount,
    sproutedCount: doc.sproutedCount ?? null,
    status: doc.status,
    notes: doc.notes ?? null,
  };
}
