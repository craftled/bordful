import { afterEach, expect, test, vi } from "vitest";
import { generateMetadata } from "./page";

const { loadCompanyPage } = vi.hoisted(() => ({ loadCompanyPage: vi.fn() }));
vi.mock("@/lib/board/companies", () => ({ loadCompanyPage }));
vi.mock("@/components/board/board-shell", () => ({ BoardShell: vi.fn() }));
vi.mock("@/lib/board/pool", () => ({ loadBoardPool: vi.fn() }));

afterEach(() => vi.unstubAllEnvs());

test.each([true, false])(
  "self-hosted company canonical preserves noindex=%s",
  async (noindex) => {
    vi.stubEnv("NEXT_PUBLIC_SERVER_URL", "https://jobs.example.org/");
    loadCompanyPage.mockResolvedValueOnce({
      company: { name: "Acme" },
      noindex,
    });
    const metadata = await generateMetadata({
      params: Promise.resolve({ slug: "acme" }),
    });
    expect(metadata.alternates?.canonical).toBe(
      "https://jobs.example.org/companies/acme"
    );
    expect(metadata.robots).toEqual(
      noindex ? { follow: true, index: false } : undefined
    );
  }
);

test("missing company has no canonical", async () => {
  loadCompanyPage.mockResolvedValueOnce(null);
  const metadata = await generateMetadata({
    params: Promise.resolve({ slug: "missing" }),
  });
  expect(metadata.alternates).toBeUndefined();
});
