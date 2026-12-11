import path from "node:path";

import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionBeforeOperationHook,
  CollectionConfig,
} from "payload";
import { APIError } from "payload";

import { anyone, isStaff } from "@/access/roles";
import { revalidateReadTags } from "@/lib/read/revalidate";
import { READ_TAGS } from "@/lib/read/tags";

// The cached site settings embed the logo upload. Replacing or deleting that
// file must not leave the header and footer on a dead image URL.
const revalidateSiteLogo: CollectionAfterChangeHook = ({ doc }) => {
  revalidateReadTags([READ_TAGS.siteSettings]);
  return doc;
};

const revalidateSiteLogoDelete: CollectionAfterDeleteHook = ({ doc }) => {
  revalidateReadTags([READ_TAGS.siteSettings]);
  return doc;
};

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".avif"]);

// Payload checks what is inside the file but keeps the name it came with, so
// a PNG named logo.html is stored as .html. Anything serving that folder by
// extension would run it as a page.
export const requireImageExtension: CollectionBeforeOperationHook = ({
  args,
  req,
}) => {
  const name = req.file?.name;
  if (
    name !== undefined &&
    !IMAGE_EXTENSIONS.has(path.extname(name).toLowerCase())
  ) {
    throw new APIError(
      "The file name must end in .png, .jpg, .jpeg, .webp or .avif.",
      400,
      null,
      true
    );
  }
  return args;
};

// The Blob adapter lets browsers and the CDN keep a file for a year, so a
// deleted or replaced image would stay public at its old URL.
const IMAGE_CACHE = "public, max-age=3600";

export function shortenImageCache({ headers }: { headers: Headers }): Headers {
  if (headers.has("Cache-Control")) {
    headers.set("Cache-Control", IMAGE_CACHE);
  }
  return headers;
}

export const Media: CollectionConfig = {
  access: {
    create: isStaff,
    delete: isStaff,
    read: anyone,
    update: isStaff,
  },
  fields: [{ name: "alt", required: true, type: "text" }],
  hooks: {
    afterChange: [revalidateSiteLogo],
    afterDelete: [revalidateSiteLogoDelete],
    beforeOperation: [requireImageExtension],
  },
  slug: "media",
  upload: {
    mimeTypes: ["image/png", "image/jpeg", "image/webp", "image/avif"],
    modifyResponseHeaders: shortenImageCache,
    staticDir: path.resolve(process.cwd(), "media"),
  },
  versions: false,
};
