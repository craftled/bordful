// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ChangeEvent, ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";

import {
  connectAction,
  pasteKeyAction,
  resetAction,
  setAttributionAction,
  syncNowAction,
} from "@/actions/bordfeed-connect";
import {
  ATTRIBUTION_CONNECTED_ONLY_MESSAGE,
  CREDIT_SHOWN_MESSAGE,
  RESET_MESSAGE,
} from "@/lib/bordfeed/connect/messages";
import type { ConnectCardView } from "./connect-card-client";
import { ConnectCardClient } from "./connect-card-client";

// Payload's elements import CSS, which vitest cannot load.
vi.mock("@payloadcms/ui", () => ({
  Banner: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Button: ({
    children,
    extraButtonProps,
    onClick,
    type = "button",
  }: {
    children: ReactNode;
    extraButtonProps?: Record<string, string>;
    onClick?: () => void;
    type?: "button" | "submit";
  }) => (
    <button {...extraButtonProps} onClick={onClick} type={type}>
      {children}
    </button>
  ),
  CheckboxInput: ({
    checked,
    id,
    label,
    onToggle,
    readOnly,
  }: {
    checked: boolean;
    id: string;
    label: string;
    onToggle: (event: ChangeEvent<HTMLInputElement>) => void;
    readOnly: boolean;
  }) => (
    <label htmlFor={id}>
      <input
        checked={checked}
        disabled={readOnly}
        id={id}
        onChange={onToggle}
        type="checkbox"
      />
      {label}
    </label>
  ),
  Collapsible: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  ConfirmationModal: ({
    body,
    confirmLabel,
    onConfirm,
  }: {
    body: ReactNode;
    confirmLabel: string;
    onConfirm: () => void;
  }) => (
    <div>
      {body}
      <button
        data-testid="confirm-disconnect"
        onClick={onConfirm}
        type="button"
      >
        {confirmLabel}
      </button>
    </div>
  ),
  SelectInput: () => null,
  TextInput: ({
    htmlAttributes,
    id,
    onChange,
    path,
    value,
  }: {
    htmlAttributes: Record<string, string>;
    id: string;
    onChange: (event: ChangeEvent<HTMLInputElement>) => void;
    path: string;
    value: string;
  }) => (
    <input
      id={id}
      name={path}
      onChange={onChange}
      value={value}
      {...htmlAttributes}
    />
  ),
  useModal: () => ({ openModal }),
}));

const openModal = vi.hoisted(() => vi.fn());
const CREDIT_LABEL = "Show the Jobs by Bordfeed credit";
const refresh = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

vi.mock("@/actions/bordfeed-connect", () => ({
  connectAction: vi.fn(),
  pasteKeyAction: vi.fn(),
  resetAction: vi.fn(),
  setAttributionAction: vi.fn(),
  syncNowAction: vi.fn(),
  verifyCodeAction: vi.fn(),
}));

const CODE_SENT =
  "We sent a 6-digit code to owner@example.com. Enter it below.";

function view(overrides: Partial<ConnectCardView>): ConnectCardView {
  return {
    boardName: "Board",
    email: "owner@example.com",
    importedJobs: 0,
    jobsPerSync: 50,
    keyHint: null,
    lastErrorMessage: null,
    lastSyncAt: null,
    previousState: null,
    registrationExpired: false,
    showAttribution: true,
    state: "connected",
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

test("sample mode offers manual publishing without assuming jobs exist", () => {
  render(<ConnectCardClient view={view({ state: "sample" })} />);
  const card = screen.getByTestId("bordfeed-connect-card");
  expect(card.textContent).toContain(
    "Publish listings in Jobs without a Bordfeed account"
  );
  expect(card.textContent).not.toContain("shows sample jobs");
});

test("a disconnect message is not replayed after the card moves on", async () => {
  vi.mocked(resetAction).mockResolvedValueOnce({
    message: RESET_MESSAGE,
    state: "sample",
  });
  vi.mocked(connectAction).mockResolvedValueOnce({
    message: CODE_SENT,
    state: "awaiting_code",
  });

  const { rerender } = render(<ConnectCardClient view={view({})} />);

  fireEvent.click(screen.getByTestId("bordfeed-reset"));
  expect(openModal).toHaveBeenCalledOnce();
  expect(resetAction).not.toHaveBeenCalled();
  fireEvent.click(screen.getByTestId("confirm-disconnect"));
  expect(await screen.findByText(RESET_MESSAGE)).toBeTruthy();

  rerender(<ConnectCardClient view={view({ state: "sample" })} />);
  fireEvent.click(screen.getByTestId("bordfeed-register-submit"));
  expect(await screen.findByText(CODE_SENT)).toBeTruthy();

  rerender(<ConnectCardClient view={view({ state: "awaiting_code" })} />);
  expect(screen.getByTestId("bordfeed-message").textContent).toBe(CODE_SENT);
  expect(screen.queryByText(RESET_MESSAGE)).toBeNull();
});

test("a refused credit save puts the checkbox back to the saved value", async () => {
  vi.mocked(setAttributionAction).mockResolvedValueOnce({
    message: ATTRIBUTION_CONNECTED_ONLY_MESSAGE,
    state: "connected",
  });

  render(<ConnectCardClient view={view({ showAttribution: true })} />);
  const box = screen.getByLabelText(CREDIT_LABEL);
  expect((box as HTMLInputElement).checked).toBe(true);

  fireEvent.click(box);
  await waitFor(() => {
    expect(screen.getByTestId("bordfeed-error").textContent).toBe(
      ATTRIBUTION_CONNECTED_ONLY_MESSAGE
    );
  });
  expect((box as HTMLInputElement).checked).toBe(true);
});

test("a saved credit change keeps the checkbox at the click", async () => {
  vi.mocked(setAttributionAction).mockResolvedValueOnce({
    message: CREDIT_SHOWN_MESSAGE,
    state: "connected",
  });

  render(<ConnectCardClient view={view({ showAttribution: false })} />);
  const box = screen.getByLabelText(CREDIT_LABEL) as HTMLInputElement;

  fireEvent.click(box);
  expect(await screen.findByText(CREDIT_SHOWN_MESSAGE)).toBeTruthy();
  expect(vi.mocked(setAttributionAction).mock.calls[0]?.[1].get("show")).toBe(
    "true"
  );
  expect(box.checked).toBe(true);
});

test("a server state newer than the last action replaces its banner", async () => {
  vi.mocked(syncNowAction).mockResolvedValueOnce({
    message: "Synced 12 jobs.",
    state: "connected",
  });

  const { rerender } = render(<ConnectCardClient view={view({})} />);
  fireEvent.click(screen.getByTestId("bordfeed-sync-now"));
  expect(await screen.findByText("Synced 12 jobs.")).toBeTruthy();

  rerender(
    <ConnectCardClient
      view={view({
        lastErrorMessage: "Bordfeed rejected the API key.",
        previousState: "connected",
        state: "error",
      })}
    />
  );
  expect(screen.getByTestId("bordfeed-error").textContent).toBe(
    "Bordfeed rejected the API key."
  );
  expect(screen.queryByText("Synced 12 jobs.")).toBeNull();
});

test("the disconnect warning names the imported jobs it deletes", () => {
  render(
    <ConnectCardClient view={view({ importedJobs: 312, jobsPerSync: 50 })} />
  );
  expect(screen.getByTestId("bordfeed-reset-warning").textContent).toBe(
    "Disconnecting deletes 312 imported jobs and the saved key. The board switches to sample mode. Reconnecting starts with the newest jobs (up to 50)."
  );
});

test("the disconnect warning stays short with no imported jobs", () => {
  render(<ConnectCardClient view={view({ importedJobs: 0 })} />);
  expect(screen.getByTestId("bordfeed-reset-warning").textContent).toBe(
    "Disconnecting removes the saved key and switches to sample mode."
  );
});

test("a pasted API key is sent, then cleared from the form", async () => {
  vi.mocked(pasteKeyAction).mockResolvedValueOnce({
    message: "Connected.",
    state: "connected",
  });

  render(<ConnectCardClient view={view({ state: "sample" })} />);
  const key = screen.getByTestId("bordfeed-paste-key") as HTMLInputElement;
  expect(key.type).toBe("password");
  fireEvent.change(key, { target: { value: "bf_test_example_key" } });
  fireEvent.click(screen.getByTestId("bordfeed-paste-key-submit"));

  expect(await screen.findByText("Connected.")).toBeTruthy();
  expect(vi.mocked(pasteKeyAction).mock.calls[0]?.[1].get("apiKey")).toBe(
    "bf_test_example_key"
  );
  expect(key.value).toBe("");
});
