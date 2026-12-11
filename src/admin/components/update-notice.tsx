import { Banner } from "@payloadcms/ui";
import type { ServerProps } from "payload";
import type { ReactElement } from "react";

import { hasRole } from "@/access/roles";
import { checkForUpdate } from "@/lib/update-check/check";

import styles from "./update-notice.module.css";

function isStaff(user: ServerProps["user"]): boolean {
  return hasRole(user, "admin") || hasRole(user, "editor");
}

export async function UpdateNotice(
  props: ServerProps
): Promise<ReactElement | null> {
  try {
    if (!isStaff(props.user)) {
      return null;
    }

    const result = await checkForUpdate(props.payload);
    if (!result.isNewer || result.latest === null) {
      return null;
    }

    const { current, latest } = result;
    return (
      <section
        className={styles.notice}
        data-current={current}
        data-latest={latest}
        data-testid="update-notice"
      >
        <Banner type="brand">
          <span className={styles.content}>
            {`Bordful ${latest} is available. This board runs ${current}.`}
            <a
              className={styles.link}
              href={`https://github.com/craftled/bordful/releases/tag/v${latest}`}
              rel="noopener noreferrer"
              target="_blank"
            >
              Release notes
            </a>
            <a
              className={styles.link}
              href="https://github.com/craftled/bordful/blob/main/UPGRADING.md"
              rel="noopener noreferrer"
              target="_blank"
            >
              How to upgrade
            </a>
          </span>
        </Banner>
      </section>
    );
  } catch {
    return null;
  }
}
