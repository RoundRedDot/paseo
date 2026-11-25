import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { JSDOM } from "jsdom";
import Module from "node:module";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Modal } from "./modal";

const sheet = vi.hoisted(() => ({ props: null as Record<string, unknown> | null }));
const onOpenChange = () => {};
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({}),
  QueryClientProvider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@getpaseo/plugin/client/host", () => ({
  usePluginRuntimeContextBridge: () => (children: React.ReactNode) => children,
}));
vi.mock("@/contexts/toast-api-context", () => ({
  useToast: () => ({}),
  ToastApiProvider: ({ children }: { children: React.ReactNode }) => children,
}));

beforeEach(() => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>");
  vi.stubGlobal("window", dom.window);
  vi.stubGlobal("document", dom.window.document);
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const loader = Module as unknown as { _load: (request: string, ...args: unknown[]) => unknown };
  const load = loader._load;
  vi.spyOn(loader, "_load").mockImplementation((request, ...args) => {
    if (request === "../../components/adaptive-modal-sheet")
      return {
        AdaptiveModalSheet: (props: Record<string, unknown>) => {
          sheet.props = props;
          return null;
        },
      };
    return load.call(Module, request, ...args);
  });
});
afterEach(() => {
  sheet.props = null;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("passes the optional desktop maximum width to the host sheet", () => {
  const root = createRoot(document.createElement("div"));
  const render = (width?: number) => (
    <Modal title="Question" open onOpenChange={onOpenChange}>
      <Modal.Content desktopMaxWidth={width}>Body</Modal.Content>
    </Modal>
  );
  act(() => root.render(render(600)));
  expect(sheet.props?.desktopMaxWidth).toBe(600);
  act(() => root.render(render()));
  expect(sheet.props?.desktopMaxWidth).toBeUndefined();
  act(() => root.unmount());
});
