import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import PhotographyBooking from "@/lib/db/models/PhotographyBooking";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const paymentStatus = searchParams.get("paymentStatus");
    const search = searchParams.get("search");

    const filter: Record<string, any> = {};
    if (status && status !== "all") {
      filter.bookingStatus = status;
    }
    if (paymentStatus && paymentStatus !== "all") {
      filter.paymentStatus = paymentStatus;
    }
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), "i");
      filter.$or = [
        { bookingCode: regex },
        { fullName: regex },
        { mobile: regex },
        { whatsapp: regex },
        { packageTitle: regex },
        { location: regex },
        { upiTransactionId: regex },
      ];
    }

    const [
      bookings,
      totalCount,
      pendingCount,
      confirmedCount,
      completedCount,
      pendingPaymentsCount,
      revenueAgg,
    ] = await Promise.all([
      PhotographyBooking.find(filter).sort({ createdAt: -1 }).limit(100).lean(),
      PhotographyBooking.countDocuments(),
      PhotographyBooking.countDocuments({ bookingStatus: "pending" }),
      PhotographyBooking.countDocuments({ bookingStatus: "confirmed" }),
      PhotographyBooking.countDocuments({ bookingStatus: "completed" }),
      PhotographyBooking.countDocuments({
        paymentStatus: { $in: ["pending_payment", "pending_verification"] },
        bookingStatus: { $ne: "cancelled" },
      }),
      PhotographyBooking.aggregate([
        { $match: { bookingStatus: { $ne: "cancelled" } } },
        {
          $group: {
            _id: null,
            totalValue: { $sum: "$totalAmount" },
            collectedAdvance: {
              $sum: {
                $cond: [
                  { $eq: ["$paymentStatus", "fully_paid"] },
                  "$totalAmount",
                  {
                    $cond: [
                      { $eq: ["$paymentStatus", "advance_paid"] },
                      "$advanceAmount",
                      0,
                    ],
                  },
                ],
              },
            },
          },
        },
      ]),
    ]);

    return NextResponse.json({
      success: true,
      data: bookings,
      stats: {
        total: totalCount,
        pending: pendingCount,
        confirmed: confirmedCount,
        completed: completedCount,
        pendingPayments: pendingPaymentsCount,
        totalValue: revenueAgg[0]?.totalValue || 0,
        collectedRevenue: revenueAgg[0]?.collectedAdvance || 0,
      },
    });
  } catch (error: any) {
    console.error("[Admin Photography Bookings GET Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load bookings" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await connectToDatabase();
    const body = await request.json();
    const { id, _id, bookingStatus, paymentStatus, adminNotes, upiTransactionId } = body;
    const targetId = id || _id;

    if (!targetId) {
      return NextResponse.json(
        { success: false, error: "Booking ID is required" },
        { status: 400 }
      );
    }

    const update: Record<string, any> = {};
    if (bookingStatus) update.bookingStatus = bookingStatus;
    if (paymentStatus) update.paymentStatus = paymentStatus;
    if (adminNotes !== undefined) update.adminNotes = String(adminNotes).trim();
    if (upiTransactionId !== undefined)
      update.upiTransactionId = String(upiTransactionId).trim();

    // Auto-confirm booking when advance is verified if still pending
    if (paymentStatus === "advance_paid" && !bookingStatus) {
      const existing = await PhotographyBooking.findById(targetId).lean();
      if (existing && existing.bookingStatus === "pending") {
        update.bookingStatus = "confirmed";
      }
    }

    const updated = await PhotographyBooking.findByIdAndUpdate(
      targetId,
      update,
      { new: true }
    );

    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Booking not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    console.error("[Admin Photography Bookings PATCH Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update booking" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { success: false, error: "Booking ID is required" },
        { status: 400 }
      );
    }

    const deleted = await PhotographyBooking.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: "Booking not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Booking deleted successfully",
    });
  } catch (error: any) {
    console.error("[Admin Photography Bookings DELETE Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to delete booking" },
      { status: 500 }
    );
  }
}
