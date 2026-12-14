// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";

import { CopyAgentInstructions } from "./copy-agent-instructions";

const AGENT_INSTRUCTIONS_LABEL = /agent instructions/iu;

function stubClipboard(reject = false) {
  const writeText = vi.fn((_text: string) =>
    reject ? Promise.reject(new Error("denied")) : Promise.resolve()
  );
  vi.stubGlobal("navigator", {
    ...globalThis.navigator,
    clipboard: { writeText },
  });
  return writeText;
}

function copiedText(writeText: ReturnType<typeof vi.fn>) {
  return String(writeText.mock.calls.at(-1)?.[0] ?? "");
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("CopyAgentInstructions", () => {
  test("defaults to Copy AI setup prompt and copies the setup prompt", async () => {
    const writeText = stubClipboard();

    render(<CopyAgentInstructions />);

    fireEvent.click(
      screen.getByRole("button", { name: "Copy AI setup prompt" })
    );

    await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
    expect(screen.getByRole("status").textContent).toContain("Copied");
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  test('purpose="customize" labels and copies the customization prompt', async () => {
    const writeText = stubClipboard();

    render(<CopyAgentInstructions purpose="customize" />);

    fireEvent.click(
      screen.getByRole("button", { name: "Copy customization prompt" })
    );

    await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
    expect(copiedText(writeText)).toContain("/docs/customization.md");
    expect(screen.getByRole("status").textContent).toContain("Copied");
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  test("customize and default prompts differ", async () => {
    const writeText = stubClipboard();

    const { unmount } = render(<CopyAgentInstructions />);
    fireEvent.click(
      screen.getByRole("button", { name: "Copy AI setup prompt" })
    );
    await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
    const defaultPrompt = copiedText(writeText);
    unmount();

    render(<CopyAgentInstructions purpose="customize" />);
    fireEvent.click(
      screen.getByRole("button", { name: "Copy customization prompt" })
    );
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(2));
    const customizePrompt = copiedText(writeText);

    expect(customizePrompt).not.toBe(defaultPrompt);
    expect(customizePrompt).toContain("/docs/customization.md");
    expect(defaultPrompt).not.toContain("/docs/customization.md");
  });

  test.each([
    ["default", undefined, "Copy AI setup prompt", ""],
    [
      "customize",
      "customize",
      "Copy customization prompt",
      "/docs/customization.md",
    ],
  ] as const)(
    "shows a selectable textarea fallback when clipboard is denied (%s)",
    async (_name, purpose, buttonName, expectedHint) => {
      stubClipboard(true);

      render(<CopyAgentInstructions purpose={purpose} />);

      fireEvent.click(screen.getByRole("button", { name: buttonName }));

      await waitFor(() =>
        expect(screen.getByRole("status").textContent).toContain(
          "Copy manually below"
        )
      );
      const textarea = screen.getByRole("textbox", {
        name: AGENT_INSTRUCTIONS_LABEL,
      }) as HTMLTextAreaElement;
      expect(textarea.readOnly).toBe(true);
      expect(textarea.value).toBeTruthy();
      if (expectedHint) {
        expect(textarea.value).toContain(expectedHint);
      }
      textarea.focus();
      expect(textarea.selectionStart).toBe(0);
      expect(textarea.selectionEnd).toBe(textarea.value.length);
    }
  );
});
