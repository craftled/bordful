"use client";

import {
  Button,
  FieldDescription,
  fieldBaseClass,
  TextInput,
  useField,
  useFormFields,
} from "@payloadcms/ui";
import type { TextFieldClientProps } from "payload";
import type { ChangeEvent } from "react";
import { useCallback } from "react";

import { pairedColorKey } from "@/theme/contrast";
import styles from "./color-field.module.css";
import {
  colorFieldKey,
  colorFieldLabel,
  colorFieldModel,
  pairedFieldPath,
} from "./color-field-model";

function stringValue(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function ColorField({
  field,
  path: pathFromProps,
  readOnly,
}: TextFieldClientProps) {
  const { disabled, path, setValue, showError, value } = useField<string>({
    potentiallyStalePath: pathFromProps,
  });
  const locked = Boolean(readOnly || disabled);
  const key = colorFieldKey(path);
  const label = colorFieldLabel(key, field.label);
  const textValue = stringValue(value);
  const pair = pairedColorKey(key);
  const pairedValue = useFormFields(([fields]) => {
    if (pair === null) {
      return "";
    }

    return stringValue(fields[pairedFieldPath(path, pair)]?.value);
  });
  const model = colorFieldModel(textValue, pairedValue, key);
  const inputId = `color-field-${key}-input`;
  const onChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      setValue(event.target.value);
    },
    [setValue]
  );
  const onReset = useCallback(() => {
    setValue("");
  }, [setValue]);

  // TextInput spreads these onto its <input>, but its type lists only a few.
  const inputAttributes = {
    autoCapitalize: "off",
    autoComplete: "off",
    "data-testid": inputId,
    spellCheck: false,
  } as const;

  return (
    <div className={fieldBaseClass} data-testid={`color-field-${key}`}>
      <div className={styles.row}>
        <TextInput
          className={styles.hex}
          htmlAttributes={inputAttributes}
          id={inputId}
          label={label}
          onChange={onChange}
          path={path}
          placeholder={model.swatch}
          readOnly={locked}
          required={field.required}
          showError={showError}
          value={textValue}
        />
        <input
          aria-label={`${label} swatch`}
          className={styles.swatch}
          disabled={locked}
          onChange={onChange}
          type="color"
          value={model.swatch}
        />
        <Button
          buttonStyle="secondary"
          disabled={locked}
          margin={false}
          onClick={onReset}
          size="large"
        >
          Reset to default
        </Button>
      </div>
      {model.ratio === null ? null : (
        <FieldDescription
          description={`${model.ratio}:1${model.lowContrast ? " Low contrast" : ""}`}
          path={path}
        />
      )}
      <FieldDescription description={field.admin?.description} path={path} />
    </div>
  );
}
