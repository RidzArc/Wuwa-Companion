import { catalogDb } from "@/data/db/catalogDb";
import {
  CHARACTERS,
  WEAPONS,
  ECHOES,
  SONATA_SETS,
  CATALOG_VERSION,
} from "@/data/seed/catalog-data";
import type {
  CharacterCatalogItem,
  WeaponCatalogItem,
  EchoCatalogItem,
  SonataCatalogItem,
} from "@/domain/types";

export const catalogRepo = {
  async seedCatalogIfEmpty(): Promise<void> {
    const [count, currentVer] = await Promise.all([
      catalogDb.items.count(),
      catalogDb.catalogMeta.get("catalogVersion"),
    ]);

    if (count > 0 && currentVer?.value === CATALOG_VERSION) return;

    await catalogDb.transaction("rw", [catalogDb.items, catalogDb.catalogMeta], async () => {
      // If version changed, clean previous entries to ensure fresh catalog
      if (currentVer?.value !== CATALOG_VERSION) {
        await catalogDb.items.clear();
      }

      // Seed characters
      for (const char of CHARACTERS) {
        await catalogDb.items.put({
          id: char.id,
          kind: "resonator",
          data: char,
          version: CATALOG_VERSION,
        });
      }

      // Seed weapons
      for (const wp of WEAPONS) {
        await catalogDb.items.put({
          id: wp.id,
          kind: "weapon",
          data: wp,
          version: CATALOG_VERSION,
        });
      }

      // Seed echoes
      for (const echo of ECHOES) {
        await catalogDb.items.put({
          id: echo.id,
          kind: "echo",
          data: echo,
          version: CATALOG_VERSION,
        });
      }

      // Seed sonata sets
      for (const sonata of SONATA_SETS) {
        await catalogDb.items.put({
          id: sonata.key,
          kind: "sonata",
          data: sonata,
          version: CATALOG_VERSION,
        });
      }

      await catalogDb.catalogMeta.put({
        key: "catalogVersion",
        value: CATALOG_VERSION,
      });
      await catalogDb.catalogMeta.put({
        key: "lastSeededAt",
        value: Date.now(),
      });
    });
  },

  async getCharacters(): Promise<CharacterCatalogItem[]> {
    const rows = await catalogDb.items.where("kind").equals("resonator").toArray();
    return rows.map((r) => r.data as CharacterCatalogItem);
  },

  async getCharacterById(id: string): Promise<CharacterCatalogItem | undefined> {
    const row = await catalogDb.items.get(id);
    return row ? (row.data as CharacterCatalogItem) : undefined;
  },

  async getWeapons(): Promise<WeaponCatalogItem[]> {
    const rows = await catalogDb.items.where("kind").equals("weapon").toArray();
    return rows.map((r) => r.data as WeaponCatalogItem);
  },

  async getEchoes(): Promise<EchoCatalogItem[]> {
    const rows = await catalogDb.items.where("kind").equals("echo").toArray();
    return rows.map((r) => r.data as EchoCatalogItem);
  },

  async getSonataSets(): Promise<SonataCatalogItem[]> {
    const rows = await catalogDb.items.where("kind").equals("sonata").toArray();
    return rows.map((r) => r.data as SonataCatalogItem);
  },
};
