import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import PhotographyPackage from "@/lib/db/models/PhotographyPackage";
import PhotographySettings from "@/lib/db/models/PhotographySettings";
import {
  defaultPhotographyPackages,
  defaultPhotographySettings,
  ensurePhotographySeeded,
} from "@/lib/db/photographySeedData";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await connectToDatabase();
    await ensurePhotographySeeded();

    const [packages, settings] = await Promise.all([
      PhotographyPackage.find({ active: true }).sort({ order: 1 }).lean(),
      PhotographySettings.findOne({ key: "default" }).lean(),
    ]);

    return NextResponse.json({
      success: true,
      packages: packages.length > 0 ? packages : defaultPhotographyPackages,
      settings: settings || defaultPhotographySettings,
    });
  } catch (error: any) {
    console.error("[Photography Public Packages GET Error]:", error);
    return NextResponse.json({
      success: true,
      packages: defaultPhotographyPackages,
      settings: defaultPhotographySettings,
    });
  }
}
