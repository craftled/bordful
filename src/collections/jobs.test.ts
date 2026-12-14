import type { Field } from "payload";
import { expect, test } from "vitest";

import { Jobs } from "./jobs";

const MANUAL = /published manually|manual publish/u;
interface Tab {
  fields: Field[];
  label: string;
}

function tabsOf(fields: Field[]): Tab[] {
  const tabsField = fields.find(
    (f): f is Extract<Field, { type: "tabs" }> => f.type === "tabs"
  );
  expect(tabsField).toBeDefined();
  return (tabsField?.tabs ?? []).map((t) => ({
    fields: t.fields,
    label: String(t.label),
  }));
}

function names(fields: Field[]): string[] {
  return fields.flatMap((f) => {
    if (f.type === "tabs") {
      return f.tabs.flatMap((tab) => names(tab.fields));
    }
    if ("fields" in f && Array.isArray(f.fields)) {
      return names(f.fields);
    }
    return "name" in f && typeof f.name === "string" ? [f.name] : [];
  });
}

test("job editor groups fields into the five unnamed tabs", () => {
  const tabs = tabsOf(Jobs.fields ?? []);

  expect(tabs.map((t) => t.label)).toEqual([
    "Basics",
    "Description & apply",
    "Location & workplace",
    "Compensation",
    "Advanced",
  ]);
  // Unnamed tabs carry no name, so the stored shape is unchanged.
  for (const tab of tabs) {
    expect(tab).not.toHaveProperty("name");
  }
});

test("internal metadata sits in a collapsed section under Advanced", () => {
  const tabs = tabsOf(Jobs.fields ?? []);
  const advanced = tabs.find((t) => t.label === "Advanced");
  const collapsible = advanced?.fields.find(
    (f): f is Extract<Field, { type: "collapsible" }> =>
      f.type === "collapsible"
  );

  expect(collapsible?.admin?.initCollapsed).toBe(true);
  expect(names(collapsible?.fields ?? [])).toEqual(
    expect.arrayContaining([
      "companySlug",
      "companyLogo",
      "companyDomain",
      "paymentReference",
    ])
  );
});

test("salary USD fields explain the conversion fallback", () => {
  const tabs = tabsOf(Jobs.fields ?? []);
  const compensation = tabs.find((t) => t.label === "Compensation");

  expect(names(compensation?.fields ?? [])).toEqual([
    "salaryMin",
    "salaryMax",
    "salaryCurrency",
    "salaryMinUsd",
    "salaryMaxUsd",
  ]);

  for (const field of compensation?.fields ?? []) {
    if ("name" in field && field.name?.endsWith("Usd")) {
      const description = String(
        (field.admin as { description?: unknown } | undefined)?.description
      );
      expect(description).toContain("Normally leave blank");
      expect(description).toContain("convert salary min/max");
    }
  }
});

test("company fields explain auto-creation from the name", () => {
  const tabs = tabsOf(Jobs.fields ?? []);
  const basics = tabs.find((t) => t.label === "Basics");

  expect(names(basics?.fields ?? [])).toEqual(
    expect.arrayContaining(["company", "companyName"])
  );
  for (const field of basics?.fields ?? []) {
    if (
      "name" in field &&
      (field.name === "company" || field.name === "companyName")
    ) {
      const description = String(
        (field.admin as { description?: unknown } | undefined)?.description
      );
      expect(description).toContain("created from");
      expect(description).toMatch(MANUAL);
    }
  }
});

test("every original field is still present exactly once", () => {
  const all = [
    ...names(Jobs.fields ?? []),
    // Nested tab/collapsible fields are reached by names() recursion.
  ];

  // Array row fields ("value") repeat by design; top-level names must not.
  const topLevel = all.filter((n) => n !== "value");
  expect(new Set(topLevel).size).toBe(topLevel.length);
  expect(all).toEqual(
    expect.arrayContaining([
      "title",
      "slug",
      "company",
      "companyName",
      "summary",
      "description",
      "applyUrl",
      "employmentType",
      "workplaceType",
      "countryCode",
      "salaryMinUsd",
      "featured",
      "publishedAt",
      "validThrough",
      "origin",
      "bordfeedJobId",
      "paymentReference",
    ])
  );
});
