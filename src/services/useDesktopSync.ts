import { useEffect, useState } from "react";
import { desktopSync, type SyncServerInfo } from "./desktopSyncService";

export function useDesktopSync(): SyncServerInfo & {
  pushFullState: () => Promise<void>;
  requestState: () => void;
  reconnect: () => void;
} {
  const [state, setState] = useState<SyncServerInfo>(() => desktopSync.getState());

  useEffect(() => {
    return desktopSync.subscribe(setState);
  }, []);

  return {
    ...state,
    pushFullState: () => desktopSync.pushFullState(),
    requestState: () => desktopSync.requestState(),
    reconnect: () => desktopSync.connect(),
  };
}
