import { useEffect } from "react";
import type { CatalogChange } from "@/domain/entities/catalog-change";
import { applyToChoir, applyToNotices, applyToPresentations, applyToSongs } from "@/domain/services/catalog-change.service";
import {
  type CatalogRequest,
  type CatalogResult,
} from "@/application/use-cases/catalog/load-catalog.usecase";
import { loadCatalogUseCase } from "@/di/container";
import { subscribeCatalogChanges } from "@/infrastructure/cache/catalog-sync";
import { getCurrentView } from "@/infrastructure/session/session-view";
import { useSwr } from "./use-swr";

interface CatalogData {
  choir?: Parameters<typeof applyToChoir>[0];
  presentations?: Parameters<typeof applyToPresentations>[0];
  songs?: Parameters<typeof applyToSongs>[0];
  notices?: Parameters<typeof applyToNotices>[0];
}

/** Applies a confirmed write to the data of a screen. Returns the same object when nothing changes. */
export function applyChangeToCatalogData<D extends CatalogData>(
  data: D,
  request: CatalogRequest,
  change: CatalogChange
): D {
  let next = data;
  const set = <K extends keyof CatalogData>(key: K, value: CatalogData[K]) => {
    if (value !== data[key]) next = { ...next, [key]: value };
  };

  if (data.choir) set("choir", applyToChoir(data.choir, change));
  if (data.presentations) set("presentations", applyToPresentations(data.presentations, change));
  if (data.notices) set("notices", applyToNotices(data.notices, change));
  // A list for the chorister audience is not changed by a conductor write.
  const songOptions = typeof request.songs === "object" ? request.songs : {};
  if (data.songs && !songOptions.audience) set("songs", applyToSongs(data.songs, change, songOptions));
  return next;
}

/**
 * Reads the data of a screen: cache first, then the network.
 * The key holds the view, so a conductor who switches to chorister mode starts a new read.
 * A write that the API confirmed shows on the screen at once.
 */
export function useCatalog<const R extends CatalogRequest>(request: R, enabled = true) {
  const key = `${getCurrentView()}|${JSON.stringify(request)}`;
  const swr = useSwr<CatalogResult<R>>(() => loadCatalogUseCase.execute(request), key, enabled);
  const { mutate } = swr;

  useEffect(
    () =>
      subscribeCatalogChanges((change) =>
        mutate((data) => applyChangeToCatalogData(data as CatalogData, request, change) as CatalogResult<R>)
      ),
    // The request is a constant of the screen; the key stands for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mutate, key]
  );

  return swr;
}
