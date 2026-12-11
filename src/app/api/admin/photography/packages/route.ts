import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import PhotographyPackage from "@/lib/db/models/PhotographyPackage";
import { ensurePhotographySeeded } from "@/lib/db/photographySeedData";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await connectToDatabase();
    await ensurePhotographySeeded();
    const packages = await PhotographyPackage.find().sort({ order: 1 }).lean();
    return NextResponse.json({ success: true, data: packages });
  } catch (error: any) {
    console.error("[Admin Photography Packages GET Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load packages" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    await connectToDatabase();
    const body = await request.json();
    const { _id, id, ...updateData } = body;
    const targetId = _id || id;

    if (!targetId) {
      return NextResponse.json(
        { success: false, error: "Package ID is required" },
        { status: 400 }
      );
    }

    if (updateData.extraHourRate !== undefined) {
      updateData.extraHourRate = Math.max(0, Number(updateData.extraHourRate) || 0);
    }

    if (Array.isArray(updateData.locationPrices)) {
      updateData.locationPrices = updateData.locationPrices
        .filter((lp: any) => lp.location && String(lp.location).trim())
        .map((lp: any) => ({
          location: String(lp.location).trim(),
          price: Math.max(0, Number(lp.price) || 0),
        }));
    }

    if (Array.isArray(updateData.editingTiers)) {
      updateData.editingTiers = updateData.editingTiers
        .filter((t: any) => t.label && String(t.label).trim())
        .map((t: any, idx: number) => ({
          id: String(t.id || `tier-${idx + 1}`).trim(),
          label: String(t.label).trim(),
          description: String(t.description || "").trim(),
          price: Math.max(0, Number(t.price) || 0),
        }));
    }

    if (typeof updateData.features === "string") {
      updateData.features = updateData.features
        .split("\n")
        .map((s: string) => s.trim())
        .filter(Boolean);
    }

    if (typeof updateData.additionalNotes === "string") {
      updateData.additionalNotes = updateData.additionalNotes
        .split("\n")
        .map((s: string) => s.trim())
        .filter(Boolean);
    }

    const updated = await PhotographyPackage.findByIdAndUpdate(
      targetId,
      updateData,
      { new: true }
    );

    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Package not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    console.error("[Admin Photography Packages PUT Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update package" },
      { status: 500 }
    );
  }
}
