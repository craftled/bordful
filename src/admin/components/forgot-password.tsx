import { Button } from "@payloadcms/ui";
import { FormHeader } from "@payloadcms/ui/rsc";
import type { AdminViewServerProps } from "payload";
import { formatAdminURL } from "payload/shared";
import type { ReactElement } from "react";

import styles from "./forgot-password.module.css";

const DEPLOY_DOCS =
  "https://github.com/craftled/bordful/blob/main/docs/deploy.md#admin-sign-in";

// Replaces Payload's forgot-password form. Bordful has no email adapter, so
// that form said a reset email was sent when none ever was.
export function ForgotPassword({
  initPageResult,
}: Pick<AdminViewServerProps, "initPageResult">): ReactElement {
  const { i18n, payload, user } = initPageResult.req;
  const { config } = payload;
  const loginURL = formatAdminURL({
    adminRoute: config.routes.admin,
    path: config.admin.routes.login,
  });

  // As in Payload's own view: someone signed in changes it in their account.
  if (user) {
    return (
      <section data-testid="forgot-password">
        <FormHeader heading={i18n.t("authentication:alreadyLoggedIn")} />
        <Button
          buttonStyle="ghost"
          className="forgot-password__back"
          el="link"
          url={formatAdminURL({
            adminRoute: config.routes.admin,
            path: config.admin.routes.account,
          })}
        >
          {i18n.t("authentication:account")}
        </Button>
        <Button
          buttonStyle="ghost"
          className="forgot-password__back"
          el="link"
          url={loginURL}
        >
          {i18n.t("general:backToDashboard")}
        </Button>
      </section>
    );
  }

  return (
    <section data-testid="forgot-password">
      <FormHeader
        description="This board does not send password reset emails. Ask another admin to set a new password for you in Users. If you own this board, run this from a clone of its repository:"
        heading="Reset your password"
      />
      <pre className={styles.command}>
        <code>bun run bordful reset-password --email you@example.com</code>
      </pre>
      <Button
        buttonStyle="ghost"
        className="forgot-password__back"
        el="anchor"
        newTab
        url={DEPLOY_DOCS}
      >
        How to reset a password
      </Button>
      <Button
        buttonStyle="ghost"
        className="forgot-password__back"
        el="link"
        url={loginURL}
      >
        Back to login
      </Button>
    </section>
  );
}
