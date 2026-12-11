import React from "react";
import type { Metadata } from "next";
import { connectToDatabase } from "@/lib/db/mongodb";
import PhotographyPackage from "@/lib/db/models/PhotographyPackage";
import PhotographySettings from "@/lib/db/models/PhotographySettings";
import {
  defaultPhotographyPackages,
  defaultPhotographySettings,
  ensurePhotographySeeded,
} from "@/lib/db/photographySeedData";
import PhotographyBookingClient from "@/components/photography/PhotographyBookingClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Photography & Reel Shoots Booking — UXI TECH",
  description:
    "Book Car Delivery Shoots, Birthday, Wedding & Event Reels, Personal & Couple Shoots, and Professional Reel Editing in Vijayawada, Mangalagiri, Gannavaram & Guntur. Pay 50% advance online.",
};

async function getPhotographyData() {
  try {
    await connectToDatabase();
    await ensurePhotographySeeded();

    const [packages, settings] = await Promise.all([
      PhotographyPackage.find({ active: true }).sort({ order: 1 }).lean(),
      PhotographySettings.findOne({ key: "default" }).lean(),
    ]);

    return {
      packages:
        packages.length > 0
          ? JSON.parse(JSON.stringify(packages))
          : defaultPhotographyPackages,
      settings: settings
        ? JSON.parse(JSON.stringify(settings))
        : defaultPhotographySettings,
    };
  } catch (err) {
    console.warn("Photography DB fallback:", err);
    return {
      packages: defaultPhotographyPackages,
      settings: defaultPhotographySettings,
    };
  }
}

export default async function PhotographyBookingPage() {
  const { packages, settings } = await getPhotographyData();

  return (
    <PhotographyBookingClient
      initialPackages={packages}
      initialSettings={settings}
    />
  );
}
