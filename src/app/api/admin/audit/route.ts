import { NextResponse, type NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth/rbac";
import { AuditService } from "@/lib/services/audit.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminSession(request);
  if (auth instanceof NextResponse) return auth;

  try {
    const { searchParams } = new URL(request.url);
    const limit = Number(searchParams.get("limit") || 50);
    const action = searchParams.get("action") || undefined;

    const logs = await AuditService.getLogs(limit, action);
    return NextResponse.json({ success: true, data: logs, meta: { total: logs.length } });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: { message: err?.message || "Failed to load audit logs" } },
      { status: 500 }
    );
  }
}
