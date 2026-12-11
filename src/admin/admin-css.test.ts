import { globSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { expect, test } from "vitest";

const payloadCss = readFileSync(
  createRequire(import.meta.url).resolve("@payloadcms/ui/css"),
  "utf8"
);
const VARIABLE = /var\((?<name>--[\w-]+)/gu;

// A variable Payload does not define is dropped without an error, so a Payload
// upgrade that renames one would leave our admin screens unstyled.
test.each(globSync("**/*.module.css", { cwd: import.meta.dirname }))(
  "%s reads only variables Payload defines",
  (file) => {
    const css = readFileSync(path.join(import.meta.dirname, file), "utf8");
    const names = [...css.matchAll(VARIABLE)].map((use) => use.groups?.name);
    expect(names.length).toBeGreaterThan(0);

    for (const name of names) {
      expect(payloadCss).toContain(`${name}:`);
    }
  }
);
