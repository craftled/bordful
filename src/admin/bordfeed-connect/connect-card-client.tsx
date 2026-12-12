"use client";

import {
  Banner,
  Button,
  CheckboxInput,
  Collapsible,
  ConfirmationModal,
  SelectInput,
  TextInput,
  useModal,
} from "@payloadcms/ui";
import { useRouter } from "next/navigation";
import type { ChangeEvent, ComponentProps } from "react";
import {
  startTransition,
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  connectAction,
  pasteKeyAction,
  resetAction,
  setAttributionAction,
  syncNowAction,
  verifyCodeAction,
} from "@/actions/bordfeed-connect";
import {
  ALREADY_CONNECTED_MESSAGE,
  ALREADY_ISSUED_MESSAGE,
  ATTRIBUTION_CONNECTED_ONLY_MESSAGE,
  CONNECT_LIMIT_MESSAGE,
  CREDIT_HIDDEN_MESSAGE,
  CREDIT_SHOWN_MESSAGE,
  DISCONNECT_BUSY_MESSAGE,
  disconnectWarning,
  INVALID_KEY_MESSAGE,
  INVALID_START_MESSAGE,
  NEED_CODE_MESSAGE,
  REGISTER_RATE_LIMIT_MESSAGE,
  REGISTRATION_EXPIRED_MESSAGE,
  VERIFY_LIMIT_MESSAGE,
  WORKSPACE_REQUIRED_MESSAGE,
  WRONG_CODE_MESSAGE,
} from "@/lib/bordfeed/connect/messages";
import type { ConnectStepResult } from "@/lib/bordfeed/connect/service";

import styles from "./connect-card.module.css";

export interface ConnectCardView {
  boardName: string;
  email: string;
  importedJobs: number;
  jobsPerSync: number;
  keyHint: string | null;
  lastErrorMessage: string | null;
  lastSyncAt: string | null;
  previousState: "connected" | "sample" | null;
  registrationExpired: boolean;
  showAttribution: boolean;
  state: "awaiting_code" | "connected" | "error" | "sample";
}

const ERROR_MESSAGES = new Set([
  ALREADY_CONNECTED_MESSAGE,
  DISCONNECT_BUSY_MESSAGE,
  ALREADY_ISSUED_MESSAGE,
  ATTRIBUTION_CONNECTED_ONLY_MESSAGE,
  CONNECT_LIMIT_MESSAGE,
  INVALID_KEY_MESSAGE,
  INVALID_START_MESSAGE,
  NEED_CODE_MESSAGE,
  REGISTER_RATE_LIMIT_MESSAGE,
  REGISTRATION_EXPIRED_MESSAGE,
  VERIFY_LIMIT_MESSAGE,
  WORKSPACE_REQUIRED_MESSAGE,
  WRONG_CODE_MESSAGE,
]);

const CREDIT_SAVED_MESSAGES = new Set([
  CREDIT_HIDDEN_MESSAGE,
  CREDIT_SHOWN_MESSAGE,
]);

function isProblem(result: ConnectStepResult): boolean {
  return (
    result.fallback === "paste_key" ||
    Boolean(result.workspaces?.length) ||
    result.state === "error" ||
    result.message.startsWith("Connected. The first sync failed:") ||
    ERROR_MESSAGES.has(result.message)
  );
}

function usePublish(
  result: ConnectStepResult | null,
  onResult: (result: ConnectStepResult) => void,
  serverState: ConnectCardView["state"],
  refreshOnSameState: boolean
): void {
  const router = useRouter();
  const published = useRef<ConnectStepResult | null>(null);
  useEffect(() => {
    // A state change re-runs this effect with the same result. Publish each
    // action result once, so an old one cannot replace the banner again.
    if (!result || result === published.current) {
      return;
    }

    published.current = result;
    onResult(result);
    if (result.state !== serverState || refreshOnSameState) {
      router.refresh();
    }
  }, [onResult, refreshOnSameState, result, router, serverState]);
}

const SYNC_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatSyncTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  const month = SYNC_MONTHS[date.getUTCMonth()];
  const day = date.getUTCDate();
  const year = date.getUTCFullYear();
  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  return `${month} ${day}, ${year}, ${hours}:${minutes} UTC`;
}

// TextInput spreads these onto its <input>, but its type lists only a few.
// Naming them here keeps the browser's own checks: type, pattern, required.
const EMAIL_ATTRIBUTES = {
  autoComplete: "email",
  "data-testid": "bordfeed-email",
  required: true,
  type: "email",
} as const;

const BOARD_NAME_ATTRIBUTES = {
  autoComplete: "off",
  "data-testid": "bordfeed-board-name",
  maxLength: 100,
  required: true,
} as const;

const CODE_ATTRIBUTES = {
  autoComplete: "one-time-code",
  "data-testid": "bordfeed-code",
  inputMode: "numeric",
  pattern: String.raw`\d{6}`,
  required: true,
} as const;

const API_KEY_ATTRIBUTES = {
  autoComplete: "off",
  "data-testid": "bordfeed-paste-key",
  spellCheck: false,
  type: "password",
} as const;

const DISCONNECT_MODAL = "bordfeed-disconnect";
const DISCONNECT_WARNING_ID = "bordfeed-disconnect-warning";

function SubmitButton({
  buttonStyle,
  children,
  pending,
  testId,
}: {
  buttonStyle?: "secondary";
  children: string;
  pending: boolean;
  testId: string;
}) {
  return (
    <div className={styles.actions}>
      <Button
        buttonStyle={buttonStyle}
        extraButtonProps={{ "data-testid": testId }}
        loading={pending}
        margin={false}
        size="large"
        type="submit"
      >
        {children}
      </Button>
    </div>
  );
}

function RegisterForm({
  action,
  boardName,
  email,
  intro = true,
  onBoardName,
  onEmail,
  pending,
}: {
  action: (payload: FormData) => void;
  boardName: string;
  email: string;
  intro?: boolean;
  onBoardName: (value: string) => void;
  onEmail: (value: string) => void;
  pending: boolean;
}) {
  const onEmailChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      onEmail(event.target.value);
    },
    [onEmail]
  );
  const onBoardNameChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      onBoardName(event.target.value);
    },
    [onBoardName]
  );

  return (
    <form action={action} className={styles.form}>
      {intro ? (
        <p className={styles.hint}>
          Publish listings in Jobs without a Bordfeed account. To import jobs,
          sign in to Bordfeed or create a free account.
        </p>
      ) : null}
      <TextInput
        htmlAttributes={EMAIL_ATTRIBUTES}
        id="bordfeed-email"
        label="Email"
        onChange={onEmailChange}
        path="email"
        required
        value={email}
      />
      <TextInput
        htmlAttributes={BOARD_NAME_ATTRIBUTES}
        id="bordfeed-board-name"
        label="Board name"
        onChange={onBoardNameChange}
        path="boardName"
        required
        value={boardName}
      />
      <SubmitButton pending={pending} testId="bordfeed-register-submit">
        Send code
      </SubmitButton>
    </form>
  );
}

type SelectChange = NonNullable<ComponentProps<typeof SelectInput>["onChange"]>;

function WorkspaceForm({
  action,
  boardName,
  email,
  pending,
  workspaces,
}: {
  action: (payload: FormData) => void;
  boardName: string;
  email: string;
  pending: boolean;
  workspaces: { name: string; slug: string }[];
}) {
  const [workspace, setWorkspace] = useState(workspaces[0]?.slug ?? "");
  const onWorkspaceChange = useCallback<SelectChange>((option) => {
    if (!Array.isArray(option) && typeof option?.value === "string") {
      setWorkspace(option.value);
    }
  }, []);

  return (
    <form action={action} className={styles.form}>
      <input name="boardName" type="hidden" value={boardName} />
      <input name="email" type="hidden" value={email} />
      <input name="workspace" type="hidden" value={workspace} />
      <div data-testid="bordfeed-workspace-select">
        <SelectInput
          isClearable={false}
          label="Choose which Bordfeed workspace to connect."
          name="workspace"
          onChange={onWorkspaceChange}
          options={workspaces.map(({ name, slug }) => ({
            label: name,
            value: slug,
          }))}
          path="workspace"
          value={workspace}
        />
      </div>
      <SubmitButton pending={pending} testId="bordfeed-workspace-submit">
        Continue
      </SubmitButton>
    </form>
  );
}

function VerifyForm({
  action,
  pending,
}: {
  action: (payload: FormData) => void;
  pending: boolean;
}) {
  const [code, setCode] = useState("");
  const onCodeChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setCode(event.target.value);
  }, []);

  return (
    <form action={action} className={styles.form}>
      <TextInput
        htmlAttributes={CODE_ATTRIBUTES}
        id="bordfeed-code"
        label="6-digit code"
        onChange={onCodeChange}
        path="code"
        required
        value={code}
      />
      <SubmitButton pending={pending} testId="bordfeed-verify-submit">
        Verify code
      </SubmitButton>
    </form>
  );
}

function PasteForm({
  action,
  onOpenChange,
  open,
  pending,
}: {
  action: (payload: FormData) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  pending: boolean;
}) {
  const [apiKey, setApiKey] = useState("");
  const onToggle = useCallback(
    (collapsed: boolean) => {
      onOpenChange(!collapsed);
    },
    [onOpenChange]
  );
  const onApiKeyChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setApiKey(event.target.value);
  }, []);
  // The form stays on the page after a save, so drop the key once it is sent.
  const submit = useCallback(
    (payload: FormData) => {
      setApiKey("");
      action(payload);
    },
    [action]
  );

  return (
    <Collapsible
      header={<span>Already have a Bordfeed API key?</span>}
      isCollapsed={!open}
      onToggle={onToggle}
    >
      <form action={submit} className={styles.form}>
        <TextInput
          htmlAttributes={API_KEY_ATTRIBUTES}
          id="bordfeed-paste-key"
          label="API key"
          onChange={onApiKeyChange}
          path="apiKey"
          value={apiKey}
        />
        <SubmitButton
          buttonStyle="secondary"
          pending={pending}
          testId="bordfeed-paste-key-submit"
        >
          Save API key
        </SubmitButton>
      </form>
    </Collapsible>
  );
}

function AttributionField({
  action,
  creditResult,
  pending,
  showAttribution,
  state,
}: {
  action: (payload: FormData) => void;
  creditResult: ConnectStepResult | null;
  pending: boolean;
  showAttribution: boolean;
  state: ConnectCardView["state"];
}) {
  const connected = state === "connected";
  // The box shows the click at once. The saved value follows on refresh.
  const [checked, setChecked] = useState(showAttribution);
  useEffect(() => {
    setChecked(showAttribution);
  }, [showAttribution]);
  // A save that was refused leaves the saved value as it was, so the box
  // goes back to it. A successful save is left to the refresh above.
  useEffect(() => {
    if (creditResult && !CREDIT_SAVED_MESSAGES.has(creditResult.message)) {
      setChecked(showAttribution);
    }
  }, [creditResult, showAttribution]);
  const onToggle = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const show = event.target.checked;
      setChecked(show);
      const payload = new FormData();
      payload.set("show", String(show));
      startTransition(() => {
        action(payload);
      });
    },
    [action]
  );

  return (
    <CheckboxInput
      checked={checked}
      id="bordfeed-show-attribution"
      label="Show the Jobs by Bordfeed credit"
      onToggle={onToggle}
      readOnly={!connected || pending}
    />
  );
}

function ConnectedTools({
  importedJobs,
  jobsPerSync,
  resetForm,
  resetPending,
  syncAction,
  syncPending,
}: {
  importedJobs: number;
  jobsPerSync: number;
  resetForm: (payload: FormData) => void;
  resetPending: boolean;
  syncAction: (payload: FormData) => void;
  syncPending: boolean;
}) {
  const { openModal } = useModal();
  const askConfirm = useCallback(() => {
    openModal(DISCONNECT_MODAL);
  }, [openModal]);
  const disconnect = useCallback(() => {
    startTransition(() => {
      resetForm(new FormData());
    });
  }, [resetForm]);

  return (
    <div className={styles.actions}>
      <form action={syncAction}>
        <SubmitButton pending={syncPending} testId="bordfeed-sync-now">
          Sync now
        </SubmitButton>
      </form>
      <Button
        buttonStyle="secondary"
        extraButtonProps={{ "data-testid": "bordfeed-reset" }}
        loading={resetPending}
        margin={false}
        onClick={askConfirm}
        size="large"
      >
        Disconnect
      </Button>
      <ConfirmationModal
        aria-describedby={DISCONNECT_WARNING_ID}
        body={
          <p data-testid="bordfeed-reset-warning" id={DISCONNECT_WARNING_ID}>
            {disconnectWarning(importedJobs, jobsPerSync)}
          </p>
        }
        confirmLabel="Disconnect"
        heading="Disconnect Bordfeed"
        modalSlug={DISCONNECT_MODAL}
        onConfirm={disconnect}
        role="alertdialog"
      />
    </div>
  );
}

interface PublishedResult {
  from: ConnectCardView["state"];
  result: ConnectStepResult;
}

// An action's message holds while the server view is still in the state the
// action started from (refresh pending) or the one it ended in. Once the view
// moves elsewhere, say a later refresh after the key was revoked, the
// server's state and error win over the old banner.
function bannerText(
  view: ConnectCardView,
  latest: PublishedResult | null
): { errorText: string; statusText: string } {
  const current =
    latest && (view.state === latest.from || view.state === latest.result.state)
      ? latest.result
      : null;
  if (current) {
    return isProblem(current)
      ? { errorText: current.message, statusText: "" }
      : { errorText: "", statusText: current.message };
  }
  return {
    errorText: view.state === "error" ? (view.lastErrorMessage ?? "") : "",
    statusText: view.registrationExpired ? REGISTRATION_EXPIRED_MESSAGE : "",
  };
}

export function ConnectCardClient({ view }: { view: ConnectCardView }) {
  // A save revalidates the board, so Next re-renders the card with the new
  // state. Sub-forms unmount on that render, so the action hooks live here.
  const [registerResult, registerAction, registerPending] = useActionState(
    connectAction,
    null
  );
  const [verifyResult, verifyAction, verifyPending] = useActionState(
    verifyCodeAction,
    null
  );
  const [pasteResult, pasteAction, pastePending] = useActionState(
    pasteKeyAction,
    null
  );
  const [creditResult, creditAction, creditPending] = useActionState(
    setAttributionAction,
    null
  );
  const [syncResult, syncAction, syncPending] = useActionState(
    syncNowAction,
    null
  );
  const [resetResult, resetFormAction, resetPending] = useActionState(
    resetAction,
    null
  );
  const [email, setEmail] = useState(view.email);
  const [boardName, setBoardName] = useState(view.boardName);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [workspaces, setWorkspaces] = useState<
    { name: string; slug: string }[] | null
  >(null);
  const [latest, setLatest] = useState<PublishedResult | null>(null);
  const viewState = view.state;
  const onResult = useCallback(
    (result: ConnectStepResult) => {
      setLatest({ from: viewState, result });
      if (result.fallback === "paste_key") {
        setPasteOpen(true);
      }
      setWorkspaces(
        result.workspaces && result.workspaces.length > 0
          ? result.workspaces
          : null
      );
    },
    [viewState]
  );
  usePublish(registerResult, onResult, view.state, false);
  usePublish(verifyResult, onResult, view.state, false);
  usePublish(pasteResult, onResult, view.state, false);
  usePublish(creditResult, onResult, view.state, true);
  usePublish(syncResult, onResult, view.state, true);
  usePublish(resetResult, onResult, view.state, true);
  const showRegister =
    !workspaces &&
    (view.state === "sample" ||
      view.registrationExpired ||
      (view.state === "error" && view.previousState !== "connected"));
  const showVerify =
    view.state === "awaiting_code" && !view.registrationExpired && !workspaces;
  const showTools =
    view.state === "connected" || view.previousState === "connected";
  const { errorText, statusText } = bannerText(view, latest);

  return (
    <section
      className={styles.card}
      data-state={view.state}
      data-testid="bordfeed-connect-card"
    >
      <h2>Connect Bordfeed</h2>
      <div className={styles.messages}>
        <div data-testid="bordfeed-message" role="status">
          {statusText ? <Banner>{statusText}</Banner> : null}
        </div>
        <div data-testid="bordfeed-error" role="alert">
          {errorText ? <Banner type="danger">{errorText}</Banner> : null}
        </div>
      </div>
      {showRegister ? (
        <RegisterForm
          action={registerAction}
          boardName={boardName}
          email={email}
          onBoardName={setBoardName}
          onEmail={setEmail}
          pending={registerPending}
        />
      ) : null}
      {showVerify ? (
        <>
          <VerifyForm action={verifyAction} pending={verifyPending} />
          <Collapsible
            header={<span>Use a different email</span>}
            initCollapsed
          >
            <RegisterForm
              action={registerAction}
              boardName={boardName}
              email={email}
              intro={false}
              onBoardName={setBoardName}
              onEmail={setEmail}
              pending={registerPending}
            />
          </Collapsible>
        </>
      ) : null}
      {workspaces ? (
        <WorkspaceForm
          action={registerAction}
          boardName={boardName}
          email={email}
          pending={registerPending}
          workspaces={workspaces}
        />
      ) : null}
      <PasteForm
        action={pasteAction}
        onOpenChange={setPasteOpen}
        open={pasteOpen}
        pending={pastePending}
      />
      <AttributionField
        action={creditAction}
        creditResult={creditResult}
        pending={creditPending}
        showAttribution={view.showAttribution}
        state={view.state}
      />
      {showTools ? (
        <ConnectedTools
          importedJobs={view.importedJobs}
          jobsPerSync={view.jobsPerSync}
          resetForm={resetFormAction}
          resetPending={resetPending}
          syncAction={syncAction}
          syncPending={syncPending}
        />
      ) : null}
      <p className={styles.hint} data-testid="bordfeed-last-sync">
        {view.lastSyncAt ? (
          <>
            {"Last sync "}
            <time dateTime={view.lastSyncAt}>
              {formatSyncTime(view.lastSyncAt)}
            </time>
            {view.keyHint ? ` (${view.keyHint})` : ""}
          </>
        ) : (
          "No sync yet."
        )}
      </p>
    </section>
  );
}
