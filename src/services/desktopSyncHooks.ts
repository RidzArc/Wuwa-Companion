import { accountDb } from "@/data/db/accountDb";
import { desktopSync } from "./desktopSyncService";
import { isDesktopApp } from "@/lib/platform";

const SYNCED_TABLES = [
  "profile",
  "resonators",
  "weapons",
  "echoes",
  "builds",
  "teams",
  "goals",
  "settings",
] as const;

let registered = false;

export function registerDesktopSyncHooks(): void {
  if (registered) return;
  if (!isDesktopApp()) return;
  registered = true;

  SYNCED_TABLES.forEach((tableName) => {
    const table = accountDb[tableName];
    if (!table || typeof table.hook !== "function") return;

    table.hook("creating", (primKey, obj, transaction) => {
      transaction.on("complete", () => {
        desktopSync.sendMutation({
          table: tableName,
          action: "put",
          key: primKey !== undefined ? String(primKey) : undefined,
          data: obj,
        });
      });
    });

    table.hook("updating", (modifications, primKey, obj, transaction) => {
      transaction.on("complete", () => {
        desktopSync.sendMutation({
          table: tableName,
          action: "put",
          key: primKey !== undefined ? String(primKey) : undefined,
          data: { ...obj, ...modifications },
        });
      });
    });

    table.hook("deleting", (primKey, _obj, transaction) => {
      transaction.on("complete", () => {
        desktopSync.sendMutation({
          table: tableName,
          action: "delete",
          key: primKey !== undefined ? String(primKey) : undefined,
          data: null,
        });
      });
    });
  });
}
