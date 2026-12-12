"use client";

import {
  EmailField,
  Form,
  FormSubmit,
  PasswordField,
  useAuth,
  useConfig,
  useTranslation,
} from "@payloadcms/ui";
import type { FormState } from "payload";
import { confirmPassword, email, formatAdminURL } from "payload/shared";
import { useCallback } from "react";

// Payload beta.14 normally registers the confirmation validator on a
// throttled change. A fast submit must validate the current pair too.
const initialState: FormState = {
  "confirm-password": {
    validate: (value, options) =>
      confirmPassword(value, {
        ...options,
        name: "confirm-password",
        required: true,
        type: "text",
      }),
    value: "",
  },
  email: { value: "" },
  password: { value: "" },
};

export function CreateFirstUser() {
  const { t } = useTranslation();
  const { config } = useConfig();
  const { setUser } = useAuth();
  const onRegistered = useCallback(
    (data: unknown) => setUser(data as Parameters<typeof setUser>[0]),
    [setUser]
  );

  return (
    <div className="create-first-user">
      <div className="create-first-user__header">
        <h1>{t("general:welcome")}</h1>
        <p>{t("authentication:beginCreateFirstUser")}</p>
      </div>
      <Form
        action={formatAdminURL({
          apiRoute: config.routes.api,
          path: `/${config.admin.user}/first-register`,
        })}
        className="create-first-user__form"
        initialState={initialState}
        method="POST"
        onSuccess={onRegistered}
        redirect={config.routes.admin}
      >
        <div className="create-first-user__form__inputWrap">
          <EmailField
            field={{
              name: "email",
              admin: { autoComplete: "username" },
              label: t("general:email"),
              required: true,
            }}
            path="email"
            schemaPath="email"
            validate={email}
          />
          <PasswordField
            autoComplete="new-password"
            field={{
              name: "password",
              label: t("authentication:newPassword"),
              required: true,
            }}
            path="password"
          />
          <PasswordField
            autoComplete="new-password"
            field={{
              name: "confirm-password",
              label: t("authentication:confirmPassword"),
              required: true,
            }}
            path="confirm-password"
            validate={confirmPassword}
          />
        </div>
        <div className="create-first-user__form__actions">
          <FormSubmit size="large">{t("authentication:createUser")}</FormSubmit>
        </div>
      </Form>
    </div>
  );
}
