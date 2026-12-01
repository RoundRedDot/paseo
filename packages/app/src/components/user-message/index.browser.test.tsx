import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { within } from "@testing-library/dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n as testI18n } from "@/i18n/i18next";
import { MessagePreview } from "./index";
import { createUserMessageExpansion, type UserMessageExpansion } from "./expansion";
import { UserMessageExpansionContext } from "./expansion-context";

// Load translations so the toggle exposes its real accessible name.
void testI18n;

// App sources compile against the classic JSX runtime, which expects React on the global.
beforeEach(() => vi.stubGlobal("React", React));

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  container = document.createElement("div");
  container.style.width = "400px";
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const longText = Array.from({ length: 60 }, (_, line) => `Line ${line + 1}`).join("\n");
const attachmentStyle = { height: 260 };
const view = () => within(container);

function renderMessage(expansion: UserMessageExpansion) {
  act(() =>
    root.render(
      <UserMessageExpansionContext.Provider value={expansion}>
        <MessagePreview itemId="message-1" text={longText} />
      </UserMessageExpansionContext.Provider>,
    ),
  );
}

async function waitForLayout() {
  await act(async () => {
    for (let frame = 0; frame < 2; frame += 1) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  });
}

describe("long user message preview", () => {
  it("commits the control with the mount, so the first frame is the settled one", async () => {
    renderMessage(createUserMessageExpansion());

    // Nothing has painted yet: whatever is in the DOM now is the first frame.
    expect(view().getByRole("button", { name: "Show all · 60 lines" })).toBeTruthy();
    const firstFrameHeight = container.getBoundingClientRect().height;

    await waitForLayout();
    expect(view().getByRole("button", { name: "Show all · 60 lines" })).toBeTruthy();
    expect(container.getBoundingClientRect().height).toBe(firstFrameHeight);
  });

  it("counts the wrapped text again after a resize, excluding the attachment height", async () => {
    const text = "Wrapping words ".repeat(90);
    const expansion = createUserMessageExpansion();
    const renderAttachment = (message?: string) =>
      act(() =>
        root.render(
          <UserMessageExpansionContext.Provider value={expansion}>
            <MessagePreview itemId="with-file" text={message}>
              <div style={attachmentStyle} />
            </MessagePreview>
          </UserMessageExpansionContext.Provider>,
        ),
      );
    renderAttachment(text);
    const displayedLines = () =>
      Number(
        view()
          .getByRole("button")
          .textContent!.match(/(\d+) lines/)![1],
      );
    const actualLines = () => {
      const range = document.createRange();
      range.selectNodeContents(container.querySelector('[data-message-text="true"]')!);
      return new Set(Array.from(range.getClientRects(), (rect) => rect.top)).size;
    };
    const wide = actualLines();
    expect(displayedLines()).toBe(wide);
    container.style.width = "200px";
    await waitForLayout();
    expect(actualLines()).toBeGreaterThan(wide);
    expect(displayedLines()).toBe(actualLines());
    renderAttachment();
    expect(view().getByRole("button", { name: /^Show all$/ })).toBeTruthy();
  });

  it("paints the user's expanded choice when the row remounts", async () => {
    const expansion = createUserMessageExpansion();
    renderMessage(expansion);
    act(() => view().getByRole("button", { name: "Show all · 60 lines" }).click());
    await waitForLayout();
    const expandedHeight = container.getBoundingClientRect().height;

    act(() => root.render(null));
    renderMessage(expansion);

    expect(view().getByRole("button", { name: "Show less" })).toBeTruthy();
    expect(container.getBoundingClientRect().height).toBe(expandedHeight);
  });
});
