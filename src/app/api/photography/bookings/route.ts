import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { connectToDatabase } from "@/lib/db/mongodb";
import PhotographyPackage from "@/lib/db/models/PhotographyPackage";
import PhotographySettings from "@/lib/db/models/PhotographySettings";
import PhotographyBooking from "@/lib/db/models/PhotographyBooking";
import { ensurePhotographySeeded } from "@/lib/db/photographySeedData";

export const dynamic = "force-dynamic";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

function getMinAllowedDateString(minDays: number): string {
  // Compute minimum date in IST (+05:30)
  const now = new Date();
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istNow = new Date(now.getTime() + istOffsetMs);
  istNow.setUTCDate(istNow.getUTCDate() + minDays);
  const year = istNow.getUTCFullYear();
  const month = String(istNow.getUTCMonth() + 1).padStart(2, "0");
  const day = String(istNow.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function generateBookingCode(): Promise<string> {
  const count = await PhotographyBooking.countDocuments();
  let num = count + 1;
  while (true) {
    const code = `UXI-P${String(num).padStart(3, "0")}`;
    const exists = await PhotographyBooking.exists({ bookingCode: code });
    if (!exists) return code;
    num += 1;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      packageCode,
      fullName,
      mobile,
      whatsapp,
      email,
      location,
      additionalMessage,
      preferredDate,
      preferredTime,
      extraHours,
      cameraAddonSelected,
      editingTierId,
      requirements,
      paymentMethod,
      upiTransactionId,
    } = body;

    // Basic field validation
    if (!packageCode || typeof packageCode !== "string") {
      return NextResponse.json(
        { success: false, error: "Please select a photography package." },
        { status: 400 }
      );
    }

    if (!fullName || typeof fullName !== "string" || fullName.trim().length < 2) {
      return NextResponse.json(
        { success: false, error: "Please enter your full name." },
        { status: 400 }
      );
    }

    const cleanMobile = String(mobile || "").replace(/\s+/g, "").trim();
    if (cleanMobile.length < 10) {
      return NextResponse.json(
        { success: false, error: "Please enter a valid 10-digit mobile number." },
        { status: 400 }
      );
    }

    const cleanWhatsapp = String(whatsapp || cleanMobile).replace(/\s+/g, "").trim();
    if (cleanWhatsapp.length < 10) {
      return NextResponse.json(
        { success: false, error: "Please enter a valid WhatsApp number." },
        { status: 400 }
      );
    }

    if (email && typeof email === "string" && email.trim().length > 0) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return NextResponse.json(
          { success: false, error: "Please enter a valid email address." },
          { status: 400 }
        );
      }
    }

    if (!preferredDate || typeof preferredDate !== "string") {
      return NextResponse.json(
        { success: false, error: "Please select your preferred date." },
        { status: 400 }
      );
    }

    if (!preferredTime || typeof preferredTime !== "string") {
      return NextResponse.json(
        { success: false, error: "Please select a preferred time slot." },
        { status: 400 }
      );
    }

    await connectToDatabase();
    await ensurePhotographySeeded();

    const [pkg, settings] = await Promise.all([
      PhotographyPackage.findOne({ code: packageCode, active: true }).lean(),
      PhotographySettings.findOne({ key: "default" }).lean(),
    ]);

    if (!pkg) {
      return NextResponse.json(
        { success: false, error: "Selected package is unavailable." },
        { status: 404 }
      );
    }

    const minAdvanceDays = settings?.minAdvanceDays ?? 2;
    const minDateStr = getMinAllowedDateString(minAdvanceDays);
    if (preferredDate < minDateStr) {
      return NextResponse.json(
        {
          success: false,
          error: `Online bookings require at least ${minAdvanceDays} days advance notice (earliest date: ${minDateStr}). For urgent / 1-day-before shoots, please call ${settings?.contactPhone1 || "+91 9391781748"} or ${settings?.contactPhone2 || "+91 95022 67273"}.`,
        },
        { status: 400 }
      );
    }

    // Server-side authoritative pricing calculation
    let basePrice = 0;
    let finalLocation = String(location || "").trim();
    const safeRequirements: Record<string, any> =
      requirements && typeof requirements === "object" ? { ...requirements } : {};

    if (pkg.pricingType === "editing_tiered") {
      const tiers = pkg.editingTiers || [];
      const selectedTier =
        tiers.find((t) => t.id === editingTierId) || tiers[0];
      if (!selectedTier) {
        return NextResponse.json(
          { success: false, error: "Invalid editing tier selected." },
          { status: 400 }
        );
      }
      basePrice = Number(selectedTier.price);
      finalLocation = finalLocation || "Remote / Online (Google Drive)";
      safeRequirements.editingTierId = selectedTier.id;
      safeRequirements.editingTierLabel = selectedTier.label;

      if (!safeRequirements.driveLink || String(safeRequirements.driveLink).trim().length < 5) {
        return NextResponse.json(
          {
            success: false,
            error: "Please provide the Google Drive folder link for your raw video clips.",
          },
          { status: 400 }
        );
      }
    } else {
      const matchedLoc = (pkg.locationPrices || []).find(
        (lp) => lp.location.toLowerCase() === finalLocation.toLowerCase()
      );
      if (!matchedLoc) {
        return NextResponse.json(
          {
            success: false,
            error: "Please select a valid shooting location for this package.",
          },
          { status: 400 }
        );
      }
      basePrice = Number(matchedLoc.price);
      finalLocation = matchedLoc.location;
    }

    const safeExtraHours =
      pkg.extraHourRate > 0 ? Math.max(0, Math.min(10, Math.floor(Number(extraHours) || 0))) : 0;
    const extraHourRate = pkg.extraHourRate || 0;
    const extraHoursCost = safeExtraHours * extraHourRate;

    const useCameraAddon = Boolean(cameraAddonSelected && pkg.allowCameraAddon);
    const cameraAddonCost = useCameraAddon
      ? Number(settings?.cameraAddonPrice ?? 2000)
      : 0;

    const totalAmount = basePrice + extraHoursCost + cameraAddonCost;
    const advancePercentage = Number(settings?.advancePercentage ?? 50);
    const advanceAmount = Math.round((totalAmount * advancePercentage) / 100);
    const balanceAmount = totalAmount - advanceAmount;

    const cleanUtr = String(upiTransactionId || "").trim();
    const resolvedPaymentMethod: "upi" | "cashfree" | "whatsapp_assist" =
      paymentMethod === "whatsapp_assist"
        ? "whatsapp_assist"
        : paymentMethod === "cashfree"
        ? "cashfree"
        : "upi";

    if (resolvedPaymentMethod === "upi" && settings?.upiId && cleanUtr.length < 6) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Please enter your UPI Transaction ID / UTR reference number after paying the 50% advance.",
        },
        { status: 400 }
      );
    }

    const bookingCode = await generateBookingCode();

    const booking = await PhotographyBooking.create({
      bookingCode,
      packageCode: pkg.code,
      packageTitle: pkg.title,
      fullName: fullName.trim(),
      mobile: cleanMobile,
      whatsapp: cleanWhatsapp,
      email: email ? email.trim().toLowerCase() : "",
      location: finalLocation,
      additionalMessage: String(additionalMessage || "").trim(),
      preferredDate,
      preferredTime,
      requirements: safeRequirements,
      basePrice,
      extraHours: safeExtraHours,
      extraHourRate,
      extraHoursCost,
      cameraAddonSelected: useCameraAddon,
      cameraAddonCost,
      totalAmount,
      advancePercentage,
      advanceAmount,
      balanceAmount,
      paymentMethod: resolvedPaymentMethod,
      upiTransactionId: cleanUtr,
      paymentStatus: cleanUtr ? "pending_verification" : "pending_payment",
      bookingStatus: "pending",
    });

    // Send Resend email notification to UXI TECH
    if (resend) {
      try {
        const reqRows = Object.entries(safeRequirements)
          .filter(([, val]) => val !== "" && val !== undefined && val !== null)
          .map(
            ([key, val]) =>
              `<tr><td style="padding: 5px 0; color: #94A3B8; font-size: 13px; width: 170px; text-transform: capitalize;">${key.replace(/([A-Z])/g, " $1")}:</td><td style="padding: 5px 0; color: #FFFFFF; font-size: 13px;">${String(val)}</td></tr>`
          )
          .join("");

        await resend.emails.send({
          from: "UXI TECH Photography <onboarding@resend.dev>",
          to: ["uxitech.in@gmail.com"],
          replyTo: email ? email.trim().toLowerCase() : undefined,
          subject: `📸 New Shoot Booking ${bookingCode}: ${pkg.title} — ₹${totalAmount} (50% Adv: ₹${advanceAmount})`,
          html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 620px; margin: 0 auto; background-color: #0F172A; color: #FFFFFF; border-radius: 16px; overflow: hidden; border: 1px solid #1E293B;">
              <div style="background: linear-gradient(135deg, #090E17 0%, #1D68BD 100%); padding: 28px 24px;">
                <span style="display: inline-block; padding: 4px 10px; background-color: rgba(56, 189, 248, 0.2); border-radius: 20px; font-size: 11px; font-weight: bold; color: #38BDF8; letter-spacing: 1px;">BOOKING ID: ${bookingCode}</span>
                <h1 style="margin: 10px 0 4px; font-size: 22px; font-weight: 800; color: #FFFFFF;">NEW PHOTOGRAPHY & REEL BOOKING</h1>
                <p style="margin: 0; color: #CBD5E1; font-size: 13px;">${pkg.title} · ${finalLocation}</p>
              </div>
              <div style="padding: 24px; background-color: #0B1120;">
                <h2 style="font-size: 12px; color: #38BDF8; text-transform: uppercase; letter-spacing: 1px; margin: 0 0 12px;">Customer & Schedule</h2>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 18px;">
                  <tr><td style="padding: 5px 0; color: #94A3B8; font-size: 13px; width: 170px;">Customer Name:</td><td style="padding: 5px 0; color: #FFFFFF; font-size: 14px; font-weight: 600;">${fullName.trim()}</td></tr>
                  <tr><td style="padding: 5px 0; color: #94A3B8; font-size: 13px;">Mobile:</td><td style="padding: 5px 0; color: #38BDF8; font-size: 14px; font-weight: 600;">${cleanMobile}</td></tr>
                  <tr><td style="padding: 5px 0; color: #94A3B8; font-size: 13px;">WhatsApp:</td><td style="padding: 5px 0; color: #34D399; font-size: 14px; font-weight: 600;">${cleanWhatsapp}</td></tr>
                  <tr><td style="padding: 5px 0; color: #94A3B8; font-size: 13px;">Email:</td><td style="padding: 5px 0; color: #FFFFFF; font-size: 13px;">${email || "Not provided"}</td></tr>
                  <tr><td style="padding: 5px 0; color: #94A3B8; font-size: 13px;">Date & Slot:</td><td style="padding: 5px 0; color: #FBBF24; font-size: 14px; font-weight: 700;">${preferredDate} · ${preferredTime}</td></tr>
                </table>

                <h2 style="font-size: 12px; color: #38BDF8; text-transform: uppercase; letter-spacing: 1px; margin: 16px 0 10px; border-top: 1px solid #1E293B; padding-top: 14px;">Quotation & 50% Advance</h2>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 18px;">
                  <tr><td style="padding: 5px 0; color: #94A3B8; font-size: 13px; width: 170px;">Base Package:</td><td style="padding: 5px 0; color: #FFFFFF; font-size: 13px;">₹${basePrice.toLocaleString("en-IN")}</td></tr>
                  ${safeExtraHours > 0 ? `<tr><td style="padding: 5px 0; color: #94A3B8; font-size: 13px;">Extra Hours (${safeExtraHours} hr):</td><td style="padding: 5px 0; color: #FFFFFF; font-size: 13px;">₹${extraHoursCost.toLocaleString("en-IN")}</td></tr>` : ""}
                  ${useCameraAddon ? `<tr><td style="padding: 5px 0; color: #94A3B8; font-size: 13px;">Nikon Z6 Add-on:</td><td style="padding: 5px 0; color: #FFFFFF; font-size: 13px;">₹${cameraAddonCost.toLocaleString("en-IN")}</td></tr>` : ""}
                  <tr><td style="padding: 6px 0; color: #FFFFFF; font-size: 14px; font-weight: 700;">Total Amount:</td><td style="padding: 6px 0; color: #FFFFFF; font-size: 15px; font-weight: 800;">₹${totalAmount.toLocaleString("en-IN")}</td></tr>
                  <tr><td style="padding: 6px 0; color: #34D399; font-size: 14px; font-weight: 700;">50% Advance Payable:</td><td style="padding: 6px 0; color: #34D399; font-size: 16px; font-weight: 800;">₹${advanceAmount.toLocaleString("en-IN")}</td></tr>
                  <tr><td style="padding: 5px 0; color: #94A3B8; font-size: 13px;">Remaining Balance:</td><td style="padding: 5px 0; color: #CBD5E1; font-size: 13px;">₹${balanceAmount.toLocaleString("en-IN")}</td></tr>
                  <tr><td style="padding: 5px 0; color: #94A3B8; font-size: 13px;">UTR / Transaction Ref:</td><td style="padding: 5px 0; color: #38BDF8; font-size: 13px; font-weight: 700;">${cleanUtr || "Pending / WhatsApp Assist"}</td></tr>
                </table>

                ${
                  reqRows
                    ? `<h2 style="font-size: 12px; color: #38BDF8; text-transform: uppercase; letter-spacing: 1px; margin: 16px 0 10px; border-top: 1px solid #1E293B; padding-top: 14px;">Package Requirements</h2><table style="width: 100%; border-collapse: collapse;">${reqRows}</table>`
                    : ""
                }
                ${
                  additionalMessage
                    ? `<div style="margin-top: 14px; background: #1E293B; padding: 12px; border-radius: 8px; font-size: 13px; color: #E2E8F0;"><strong>Notes:</strong> ${additionalMessage}</div>`
                    : ""
                }
              </div>
            </div>
          `,
        });
      } catch (emailErr) {
        console.error("[Photography Booking Email Error]:", emailErr);
      }
    }

    return NextResponse.json(
      {
        success: true,
        booking: {
          bookingCode: booking.bookingCode,
          packageTitle: booking.packageTitle,
          location: booking.location,
          preferredDate: booking.preferredDate,
          preferredTime: booking.preferredTime,
          totalAmount: booking.totalAmount,
          advanceAmount: booking.advanceAmount,
          balanceAmount: booking.balanceAmount,
          paymentStatus: booking.paymentStatus,
          bookingStatus: booking.bookingStatus,
          upiTransactionId: booking.upiTransactionId,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("[Photography Booking POST Error]:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to create booking. Please try again.",
      },
      { status: 500 }
    );
  }
}
