import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import PhotographySettings from "@/lib/db/models/PhotographySettings";
import { ensurePhotographySeeded } from "@/lib/db/photographySeedData";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await connectToDatabase();
    await ensurePhotographySeeded();
    const settings = await PhotographySettings.findOne({ key: "default" }).lean();
    return NextResponse.json({ success: true, data: settings });
  } catch (error: any) {
    console.error("[Admin Photography Settings GET Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch settings" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    await connectToDatabase();
    const body = await request.json();

    const update: Record<string, any> = {};
    if (body.cameraAddonName !== undefined)
      update.cameraAddonName = String(body.cameraAddonName).trim();
    if (body.cameraAddonPrice !== undefined)
      update.cameraAddonPrice = Math.max(0, Number(body.cameraAddonPrice) || 0);
    if (body.cameraAddonDescription !== undefined)
      update.cameraAddonDescription = String(body.cameraAddonDescription).trim();
    if (body.advancePercentage !== undefined)
      update.advancePercentage = Math.min(
        100,
        Math.max(1, Number(body.advancePercentage) || 50)
      );
    if (body.minAdvanceDays !== undefined)
      update.minAdvanceDays = Math.max(0, Number(body.minAdvanceDays) || 2);
    if (body.contactPhone1 !== undefined)
      update.contactPhone1 = String(body.contactPhone1).trim();
    if (body.contactPhone2 !== undefined)
      update.contactPhone2 = String(body.contactPhone2).trim();
    if (body.whatsappNumber !== undefined)
      update.whatsappNumber = String(body.whatsappNumber).replace(/[^\d]/g, "");
    if (body.upiId !== undefined) update.upiId = String(body.upiId).trim();
    if (body.upiPayeeName !== undefined)
      update.upiPayeeName = String(body.upiPayeeName).trim();
    if (body.paymentMode !== undefined) update.paymentMode = body.paymentMode;
    if (Array.isArray(body.timeSlots)) {
      update.timeSlots = body.timeSlots
        .map((s: string) => String(s).trim())
        .filter(Boolean);
    } else if (typeof body.timeSlots === "string") {
      update.timeSlots = body.timeSlots
        .split("\n")
        .map((s: string) => s.trim())
        .filter(Boolean);
    }

    const updated = await PhotographySettings.findOneAndUpdate(
      { key: "default" },
      { $set: update },
      { upsert: true, new: true }
    );

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    console.error("[Admin Photography Settings PUT Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update settings" },
      { status: 500 }
    );
  }
}
