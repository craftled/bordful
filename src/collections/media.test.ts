import path from "node:path";

import { beforeEach, expect, test, vi } from "vitest";

const revalidated = vi.hoisted(() => ({ tags: [] as string[] }));

vi.mock("next/cache", () => ({
  revalidateTag: (tag: string) => {
    revalidated.tags.push(tag);
  },
}));

const { Media, requireImageExtension, shortenImageCache } = await import(
  "./media"
);

const doc = { alt: "Logo", filename: "logo.png", id: 1 };

beforeEach(() => {
  revalidated.tags = [];
});

test("replacing a media file refreshes the cached site settings logo", async () => {
  const [hook] = Media.hooks?.afterChange ?? [];
  await hook?.({ doc, operation: "update", previousDoc: doc } as never);
  expect(revalidated.tags).toEqual(["site-settings"]);
});

test("deleting a media file refreshes the cached site settings logo", async () => {
  const [hook] = Media.hooks?.afterDelete ?? [];
  await hook?.({ doc, id: doc.id } as never);
  expect(revalidated.tags).toEqual(["site-settings"]);
});

test("uploads are stored in the local media directory", () => {
  expect(Media.upload).toMatchObject({
    staticDir: path.resolve(process.cwd(), "media"),
  });
  expect(Media.upload).not.toHaveProperty("disableLocalStorage", true);
});

test("an upload must be named like an image", () => {
  const upload = (name?: string) =>
    requireImageExtension({
      args: {},
      req: name === undefined ? {} : { file: { name } },
    } as never);

  for (const name of ["logo.html", "logo.svg", "logo", "logo.png.html"]) {
    expect(() => upload(name)).toThrow("must end in");
  }
  for (const name of ["logo.png", "LOGO.JPG", "a.b.webp", undefined]) {
    expect(() => upload(name)).not.toThrow();
  }
});

test("a deleted image leaves the cache within the hour", () => {
  const { upload } = Media;
  expect(typeof upload === "object" && upload.modifyResponseHeaders).toBe(
    shortenImageCache
  );
  const headers = new Headers({ "Cache-Control": "public, max-age=31536000" });
  expect(shortenImageCache({ headers }).get("Cache-Control")).toBe(
    "public, max-age=3600"
  );
  expect([...shortenImageCache({ headers: new Headers() })]).toEqual([]);
});
