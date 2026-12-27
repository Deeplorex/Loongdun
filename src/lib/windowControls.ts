import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";

export function isTauriWindow(): boolean {
  try {
    return isTauri();
  } catch {
    return false;
  }
}

export async function minimizeWindow(): Promise<void> {
  if (!isTauriWindow()) return;
  await getCurrentWindow().minimize();
}

export async function toggleMaximizeWindow(): Promise<void> {
  if (!isTauriWindow()) return;
  await getCurrentWindow().toggleMaximize();
}

export async function closeWindow(): Promise<void> {
  if (!isTauriWindow()) return;
  // Always use close() rather than destroy() so Rust CloseRequested honors exit/tray preference.
  await getCurrentWindow().close();
}

export async function startWindowDragging(): Promise<void> {
  if (!isTauriWindow()) return;
  await getCurrentWindow().startDragging();
}

export async function getWindowMaximized(): Promise<boolean> {
  if (!isTauriWindow()) return false;
  try {
    return await getCurrentWindow().isMaximized();
  } catch {
    return false;
  }
}

export async function subscribeWindowMaximized(
  onChange: (maximized: boolean) => void,
): Promise<() => void> {
  if (!isTauriWindow()) return () => undefined;
  const win = getCurrentWindow();
  let disposed = false;
  let lastValue: boolean | null = null;
  const sync = async () => {
    try {
      const next = await win.isMaximized();
      if (!disposed && next !== lastValue) {
        lastValue = next;
        onChange(next);
      }
    } catch {
      // Ignore transient window state queries during teardown.
    }
  };
  await sync();
  const unlisten = await win.onResized(() => {
    void sync();
  });
  return () => {
    disposed = true;
    unlisten();
  };
}
