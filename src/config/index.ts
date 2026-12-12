// biome-ignore-all lint/performance/noBarrelFile: Keep the board config and its schema helpers available from one import.
export { default as bordfulConfig } from "../../bordful.config";
export {
  type BordfulConfig,
  type BordfulConfigInput,
  defineBordfulConfig,
  JOBS_PER_DAY,
  JOBS_PER_SYNC,
} from "./define-config";
