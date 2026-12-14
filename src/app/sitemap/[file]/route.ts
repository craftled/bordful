import { sitemapFile } from "@/lib/seo/sitemap-files";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ file: string }> }
) {
  return sitemapFile((await params).file);
}
