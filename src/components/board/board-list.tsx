import type { ComponentProps } from "react";
import { customSlots } from "@/custom";
import { BoardRows } from "./board-rows";

// BoardWorkspace already sends these jobs to the browser. Reuse that data
// for the SSR list instead of also serializing each row's element tree.
// Custom slots remain server-rendered, once per job.
export function BoardList(
  props: Omit<ComponentProps<typeof BoardRows>, "extras">
) {
  const Extra = customSlots["job-card-extra"];
  return (
    <BoardRows
      {...props}
      extras={
        Extra ? props.jobs.map((job) => <Extra key={job.id} />) : undefined
      }
    />
  );
}
