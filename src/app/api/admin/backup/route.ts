import { NextResponse, type NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth/rbac";
import { BackupService } from "@/lib/services/backup.service";
import { AuditService } from "@/lib/services/audit.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminSession(request);
  if (auth instanceof NextResponse) return auth;

  try {
    const snapshot = await BackupService.createSanitizedSnapshot();

    await AuditService.record({
      action: "BACKUP_EXPORTED",
      actorId: auth.user.userId,
      actorName: auth.user.fullName || auth.user.phone || "Admin",
      actorRole: auth.user.role,
      targetType: "settings",
      targetId: "full-snapshot",
      summary: `Exported sanitized store backup (${snapshot.metadata.counts.products} products, ${snapshot.metadata.counts.orders} orders)`,
    });

    const format = request.nextUrl.searchParams.get("format");
    if (format === "preview") {
      return NextResponse.json({
        success: true,
        data: snapshot.metadata,
      });
    }

    const dateTag = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(snapshot, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="ra-universal-backup-${dateTag}.json"`,
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to generate backup snapshot";
    return NextResponse.json(
      { success: false, error: { message } },
      { status: 500 }
    );
  }
}
