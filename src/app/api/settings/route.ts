import { NextResponse } from "next/server";
import { SettingsService } from "@/lib/services/settings.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await SettingsService.getSettings();
    return NextResponse.json({ success: true, data: settings });
  } catch (error) {
    console.error("[PublicSettingsAPI] Failed to load settings:", error);
    return NextResponse.json(
      { success: false, error: { message: "Failed to load store settings" } },
      { status: 500 }
    );
  }
}
