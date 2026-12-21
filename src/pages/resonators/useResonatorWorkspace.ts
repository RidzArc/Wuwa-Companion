import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { kuroGuideService } from "@/services/kuroGuideService";
import {
  getEncoreCharacterDetail,
  peekEncoreCharacterDetail,
  type EncoreCharacterDetail,
} from "@/services/encoreCharacterService";
import { catalogRepo } from "@/data/repositories/catalogRepo";
import { weaponsRepo } from "@/data/repositories/weaponsRepo";
import { echoesRepo } from "@/data/repositories/echoesRepo";
import { buildsRepo } from "@/data/repositories/buildsRepo";
import { catalogDb, type CatalogItemRecord } from "@/data/db/catalogDb";
import type {
  BuildPreset,
  CharacterCatalogItem,
  EchoCatalogItem,
  EchoInstance,
  ResonatorInstance,
  SonataCatalogItem,
  WeaponCatalogItem,
  WeaponInstance,
} from "@/domain/types";

interface Options {
  catalogItem: CharacterCatalogItem | undefined;
  /** The account's instance of this Resonator (undefined when not owned). */
  resonator: ResonatorInstance | undefined;
  /** Fetch the Encore.moe detail (full-body art, bio, tags) for this character. */
  loadEncore: boolean;
}

/**
 * Everything the Resonator stage needs about one character: equipment, echoes,
 * the official Kuro guide and the calculated combat stats. Mirrors the data the
 * detail page reads so both screens show the same numbers.
 */
export function useResonatorWorkspace({ catalogItem, resonator, loadEncore }: Options) {
  const effectiveResonator: ResonatorInstance | undefined = useMemo(() => {
    if (resonator) return resonator;
    if (!catalogItem) return undefined;
    // Preview record for characters the account does not own.
    return {
      id: `preview:${catalogItem.id}`,
      characterId: catalogItem.id,
      level: 90,
      ascension: 6,
      sequence: 0,
      forteLevels: {
        normalAttack: 10,
        resonanceSkill: 10,
        resonanceLiberation: 10,
        forteCircuit: 10,
        introSkill: 10,
      },
      owned: false,
      favorite: false,
      priority: 3,
      buildStatus: "Recommended",
      source: "catalog",
      createdAt: 0,
      updatedAt: 0,
    };
  }, [resonator, catalogItem]);

  const builds = useLiveQuery<BuildPreset[]>(
    () => (resonator?.id ? buildsRepo.getByResonatorId(resonator.id) : []),
    [resonator?.id]
  );

  const assignedWeapon = useLiveQuery<WeaponInstance | undefined>(
    () => (resonator?.id ? weaponsRepo.getByResonatorId(resonator.id) : undefined),
    [resonator?.id]
  );

  const weaponCatalog = useLiveQuery<WeaponCatalogItem | undefined>(
    () =>
      assignedWeapon
        ? catalogDb.items
            .get(assignedWeapon.weaponId)
            .then((r: CatalogItemRecord | undefined) => r?.data as WeaponCatalogItem)
        : undefined,
    [assignedWeapon?.weaponId]
  );

  const allEchoes = useLiveQuery<EchoInstance[]>(() => echoesRepo.getAll(), []);
  const catalogEchoes = useLiveQuery<EchoCatalogItem[]>(() => catalogRepo.getEchoes(), []);
  const sonataSets = useLiveQuery<SonataCatalogItem[]>(() => catalogRepo.getSonataSets(), []);

  const echoCatalogMap = useMemo(() => {
    const map = new Map<string, EchoCatalogItem>();
    if (catalogEchoes) for (const e of catalogEchoes) map.set(e.id, e);
    return map;
  }, [catalogEchoes]);

  const sonataMap = useMemo(() => {
    const map = new Map<string, SonataCatalogItem>();
    if (sonataSets) for (const s of sonataSets) map.set(s.key, s);
    return map;
  }, [sonataSets]);

  const defaultBuild = builds?.find((b) => b.isDefault) || builds?.[0];

  const equippedEchoes = useMemo(() => {
    return [0, 1, 2, 3, 4].map((idx) => {
      const echoId = defaultBuild?.echoSlotIds?.[idx];
      return echoId ? allEchoes?.find((e) => e.id === echoId) : undefined;
    });
  }, [defaultBuild?.echoSlotIds, allEchoes]);

  const totalEchoCost = useMemo(
    () => equippedEchoes.reduce((sum, echo) => sum + (echo ? echo.cost : 0), 0),
    [equippedEchoes]
  );

  const activeSonataSynergies = useMemo(() => {
    const setCounts: Record<string, number> = {};
    for (const echo of equippedEchoes) {
      if (echo?.setKey) setCounts[echo.setKey] = (setCounts[echo.setKey] || 0) + 1;
    }
    const synergies: { sonata: SonataCatalogItem; count: number; active5: boolean; active2: boolean }[] = [];
    for (const [key, count] of Object.entries(setCounts)) {
      const sonata = sonataMap.get(key);
      if (sonata && count >= 2) {
        synergies.push({ sonata, count, active5: count >= 5, active2: count >= 2 });
      }
    }
    return synergies;
  }, [equippedEchoes, sonataMap]);

  const kuroGuide = useMemo(
    () => kuroGuideService.getGuide(catalogItem?.roleGbId, catalogItem?.name),
    [catalogItem]
  );

  const calculatedStats = useMemo(() => {
    if (!effectiveResonator || !catalogItem) return {};
    return kuroGuideService.calculateCurrentStats({
      resonator: effectiveResonator,
      catalogItem,
      weaponInstance: assignedWeapon,
      weaponCatalog,
      equippedEchoes,
    });
  }, [effectiveResonator, catalogItem, assignedWeapon, weaponCatalog, equippedEchoes]);

  // The result of the last fetch, tagged with the character it belongs to. It is never
  // reset on a character change: a stale id just means "not this character's data".
  const [fetched, setFetched] = useState<{ id: string; detail: EncoreCharacterDetail | null } | null>(null);
  const encoreId = catalogItem?.roleGbId ? String(catalogItem.roleGbId) : undefined;

  // Characters opened before come straight from the service cache, with no empty frame in between.
  const cachedDetail = loadEncore ? peekEncoreCharacterDetail(encoreId) : null;
  const encoreDetail = !loadEncore
    ? null
    : (fetched && fetched.id === encoreId ? fetched.detail : null) ?? cachedDetail;
  const encoreLoading =
    loadEncore && Boolean(encoreId) && !cachedDetail && !(fetched && fetched.id === encoreId);

  useEffect(() => {
    if (!loadEncore || !encoreId) return;
    if (peekEncoreCharacterDetail(encoreId)) return;
    let active = true;
    void getEncoreCharacterDetail(encoreId).then((detail) => {
      if (active) setFetched({ id: encoreId, detail });
    });
    return () => {
      active = false;
    };
  }, [loadEncore, encoreId]);

  return {
    effectiveResonator,
    assignedWeapon,
    weaponCatalog,
    equippedEchoes,
    echoCatalogMap,
    sonataMap,
    activeSonataSynergies,
    totalEchoCost,
    kuroGuide,
    calculatedStats,
    encoreDetail,
    encoreLoading,
  };
}
