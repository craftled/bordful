const id = process.env.VITEST_POOL_ID;
if (!(id && /^[1-9]\d*$/u.test(id))) {
  throw new Error("Missing Vitest pool ID");
}
const url = new URL(process.env.DATABASE_URL_TEST ?? "");
if (url.pathname !== "/bordful_int") {
  throw new Error("Expected the disposable bordful_int CI database");
}
url.pathname = `/bordful_${id}_int`;
process.env.DATABASE_URL_TEST = url.href;
