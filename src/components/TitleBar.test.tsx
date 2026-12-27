import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TitleBar } from "./TitleBar";

const controls = vi.hoisted(() => ({
  minimizeWindow: vi.fn().mockResolvedValue(undefined),
  toggleMaximizeWindow: vi.fn().mockResolvedValue(undefined),
  closeWindow: vi.fn().mockResolvedValue(undefined),
  startWindowDragging: vi.fn().mockResolvedValue(undefined),
  getWindowMaximized: vi.fn().mockResolvedValue(false),
  subscribeWindowMaximized: vi.fn(),
}));

vi.mock("../lib/windowControls", () => controls);

describe("TitleBar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    controls.getWindowMaximized.mockResolvedValue(false);
    controls.subscribeWindowMaximized.mockResolvedValue(() => undefined);
  });

  it("renders Windows caption controls and invokes window actions", async () => {
    render(<TitleBar variant="gate" />);

    await userEvent.click(screen.getByRole("button", { name: "最小化" }));
    expect(controls.minimizeWindow).toHaveBeenCalledOnce();

    await userEvent.click(screen.getByRole("button", { name: "最大化" }));
    expect(controls.toggleMaximizeWindow).toHaveBeenCalledOnce();

    await userEvent.click(screen.getByRole("button", { name: "关闭窗口" }));
    expect(controls.closeWindow).toHaveBeenCalledOnce();
  });

  it("updates maximize/restore label when maximized state changes", async () => {
    let listener: ((maximized: boolean) => void) | undefined;
    controls.subscribeWindowMaximized.mockImplementation(async (callback) => {
      listener = callback;
      return () => undefined;
    });
    const onMaximizedChange = vi.fn();

    render(<TitleBar variant="shell" title="全部凭证" onMaximizedChange={onMaximizedChange} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "最大化" })).toBeInTheDocument());

    act(() => {
      listener?.(true);
    });
    expect(screen.getByRole("button", { name: "还原窗口" })).toBeInTheDocument();
    expect(onMaximizedChange).toHaveBeenCalledWith(true);

    act(() => {
      listener?.(false);
    });
    expect(screen.getByRole("button", { name: "最大化" })).toBeInTheDocument();
    expect(onMaximizedChange).toHaveBeenCalledWith(false);
  });

  it("starts dragging on drag region and double-click toggles maximize, ignoring buttons", () => {
    render(
      <TitleBar
        variant="shell"
        title="全部凭证"
        onCycleTheme={vi.fn()}
        onOpenSettings={vi.fn()}
        onLock={vi.fn()}
      />,
    );

    const header = screen.getByRole("banner");
    fireEvent.mouseDown(header, { button: 0, detail: 1 });
    expect(controls.startWindowDragging).toHaveBeenCalledOnce();

    fireEvent.doubleClick(header);
    expect(controls.toggleMaximizeWindow).toHaveBeenCalledOnce();

    const settingsBtn = screen.getByRole("button", { name: "设置" });
    fireEvent.mouseDown(settingsBtn, { button: 0, detail: 1 });
    fireEvent.doubleClick(settingsBtn);
    expect(controls.startWindowDragging).toHaveBeenCalledOnce();
    expect(controls.toggleMaximizeWindow).toHaveBeenCalledOnce();
  });

  it("renders workspace utilities in shell variant and invokes callbacks", async () => {
    const onCycleTheme = vi.fn();
    const onOpenSettings = vi.fn();
    const onLock = vi.fn();

    render(
      <TitleBar
        variant="shell"
        title="关系图谱"
        onCycleTheme={onCycleTheme}
        onOpenSettings={onOpenSettings}
        onLock={onLock}
      />,
    );

    expect(screen.getByText("龙盾")).toBeInTheDocument();
    expect(screen.getByText("关系图谱")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "切换主题" }));
    await userEvent.click(screen.getByRole("button", { name: "设置" }));
    await userEvent.click(screen.getByRole("button", { name: "锁定" }));

    expect(onCycleTheme).toHaveBeenCalledOnce();
    expect(onOpenSettings).toHaveBeenCalledOnce();
    expect(onLock).toHaveBeenCalledOnce();
  });
});
