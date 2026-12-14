"use client";
import { useActionState } from "react";
import { loadSamplesAction } from "@/actions/bordfeed-connect";
import styles from "./connect-card.module.css";

const settings = "/admin/globals/site-settings";
export function Welcome({
  home,
  named,
  branded,
  published,
  submissions,
  canSample,
}: {
  home: string;
  named: boolean;
  branded: boolean;
  published: boolean;
  submissions: boolean;
  canSample: boolean;
}) {
  const [result, action, pending] = useActionState(loadSamplesAction, "");
  const steps = [
    { label: "Name your board", href: settings, done: named },
    { label: "Add a logo and choose colors", href: settings, done: branded },
    {
      label: published ? "Manage your jobs" : "Publish your first job",
      href: published
        ? "/admin/collections/jobs"
        : "/admin/collections/jobs/create",
      done: published,
    },
    { label: "Accept employer submissions", href: settings, done: submissions },
  ];
  return (
    <section aria-label="Board setup" className={styles.welcome}>
      <div className={styles.top}>
        <h2>{published ? "Your job board" : "Welcome to your job board"}</h2>
        <a href={home} rel="noreferrer" target="_blank">
          View board ↗
        </a>
      </div>
      <p>
        Publish jobs yourself or accept submissions. You can run your board
        without a Bordfeed account.
      </p>
      <ol>
        {steps.map(({ label, href, done }, index) => (
          <li key={label}>
            <a href={href}>
              <span
                aria-label={done ? "Complete" : `Step ${index + 1}`}
                role="img"
              >
                {done ? "✓" : index + 1}
              </span>
              {label}
            </a>
            {index === 2 && canSample ? (
              <form action={action}>
                <button disabled={pending} type="submit">
                  {pending ? "Loading jobs…" : "Load sample jobs"}
                </button>
              </form>
            ) : null}
            {index === 3 ? <small>Optional</small> : null}
          </li>
        ))}
      </ol>
      {canSample ? (
        <small>
          Sample jobs from Bordfeed appear publicly. They stay out of search
          indexes, feeds and alerts.
        </small>
      ) : null}
      <div role="status">{result}</div>
    </section>
  );
}
