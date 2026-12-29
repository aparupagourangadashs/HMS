import { getCurrentUser } from "@/lib/session";
import { can } from "@/lib/permissions";
import { findReport, parseFilters } from "@/lib/reports";
import { toCsv } from "@/lib/csv";

export async function GET(request: Request, { params }: RouteContext<"/reports/[slug]/export">) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in required", { status: 401 });
  if (!can(user.role, "reports")) return new Response("Forbidden", { status: 403 });
  const { slug } = await params;
  const report = findReport(slug);
  if (!report) return new Response("Not found", { status: 404 });

  const filters = parseFilters(Object.fromEntries(new URL(request.url).searchParams));
  const result = await report.run(filters);
  return new Response(toCsv(result), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}_${filters.from}_${filters.to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
