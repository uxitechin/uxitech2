"use client";

import React, { useState, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import UpiQrCode from "@/components/photography/UpiQrCode";
import {
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  MessageCircle,
  Calendar,
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  Copy,
  ShieldCheck,
  X,
  Plus,
  Minus,
  ExternalLink,
  Info,
} from "lucide-react";

export interface LocationPrice {
  location: string;
  price: number;
}

export interface EditingTier {
  id: string;
  label: string;
  description: string;
  price: number;
}

export interface PhotographyPackageDTO {
  _id?: string;
  code: string;
  numberLabel: string;
  title: string;
  subtitle: string;
  badge: string;
  pricingType: "location_fixed" | "location_hourly" | "editing_tiered";
  durationLabel: string;
  deliveryLabel: string;
  features: string[];
  additionalNotes: string[];
  locationPrices: LocationPrice[];
  editingTiers: EditingTier[];
  extraHourRate: number;
  allowCameraAddon: boolean;
  active: boolean;
  order: number;
}

export interface PhotographySettingsDTO {
  cameraAddonName: string;
  cameraAddonPrice: number;
  cameraAddonDescription: string;
  advancePercentage: number;
  minAdvanceDays: number;
  contactPhone1: string;
  contactPhone2: string;
  whatsappNumber: string;
  upiId: string;
  upiPayeeName: string;
  paymentMode: "upi_manual" | "cashfree";
  timeSlots: string[];
}

interface BookingResult {
  bookingCode: string;
  packageTitle: string;
  location: string;
  preferredDate: string;
  preferredTime: string;
  totalAmount: number;
  advanceAmount: number;
  balanceAmount: number;
  paymentStatus: string;
  bookingStatus: string;
  upiTransactionId?: string;
}

function getMinDateIST(minDays: number): string {
  const now = new Date();
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const ist = new Date(now.getTime() + istOffsetMs);
  ist.setUTCDate(ist.getUTCDate() + minDays);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ist.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatINR(amount: number): string {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

function getPackageImage(code: string): string {
  switch (code) {
    case "car-delivery":
      return "/photography/car-delivery.jpg";
    case "event-shoot":
      return "/photography/event-shoot.jpg";
    case "personal-couple":
      return "/photography/couple-reel.jpg";
    case "reel-editing":
      return "/photography/reel-editing.jpg";
    default:
      return "/photography/car-delivery.jpg";
  }
}

function getStartingPrice(pkg: PhotographyPackageDTO): string {
  if (pkg.pricingType === "editing_tiered" && pkg.editingTiers?.length) {
    const prices = pkg.editingTiers.map((t) => t.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    return min === max ? formatINR(min) : `${formatINR(min)} – ${formatINR(max)}`;
  }
  if (pkg.locationPrices?.length) {
    const min = Math.min(...pkg.locationPrices.map((l) => l.price));
    return `From ${formatINR(min)}`;
  }
  return "Custom";
}

const FAQS = [
  {
    q: "How much advance payment is required to confirm a booking?",
    a: "A 50% advance payment is required to lock your date and slot for whichever package you select (including Car Delivery, Event Shoots, Personal/Couple Shoots, and Reel Editing). The remaining 50% balance is payable on the shoot day or before final edited reel delivery.",
  },
  {
    q: "How many days in advance do I need to book?",
    a: "Online bookings require a minimum of 2 days advance notice so our crew can schedule equipment and locations properly. If you need an urgent shoot (1 day before or same-day) or want to discuss other custom events, please call or WhatsApp +91 9391781748 or +91 95022 67273 directly.",
  },
  {
    q: "What is the Nikon Z6 Professional Camera Add-on?",
    a: "Our standard packages are shot on high-end iPhone setups optimised for fast vertical Reels. You can upgrade any shooting package to our full-frame Nikon Z6 mirrorless professional camera for an additional ₹2,000 for superior cinematic depth, low-light performance, and crisp portraits.",
  },
  {
    q: "How does the Professional Reel Editing package (Editing Only) work?",
    a: "Upload all your original raw video clips to a Google Drive folder (set access to 'Anyone with the link'), share 2–3 reference reel links for the editing style you want, mention your song/audio, duration, and any text/captions/logos. Pay the 50% advance to start editing.",
  },
  {
    q: "What is your delivery timeline?",
    a: "Car Delivery Shoots feature express delivery within 12 hours. Birthday, Wedding & Event Shoots, Personal/Couple Shoots, and Reel Editing packages are typically delivered within 24–48 hours depending on complexity.",
  },
  {
    q: "What is the cancellation & rescheduling policy?",
    a: "Rescheduling is free if requested at least 24 hours before the shoot (subject to slot availability). Cancellations made 48+ hours prior receive a 50% refund of the advance or full credit toward a future shoot within 60 days. Cancellations within 24 hours of the scheduled slot are non-refundable.",
  },
];

export default function PhotographyBookingClient({
  initialPackages,
  initialSettings,
}: {
  initialPackages: PhotographyPackageDTO[];
  initialSettings: PhotographySettingsDTO;
}) {
  const packages = initialPackages;
  const settings = initialSettings;

  const bookingSectionRef = useRef<HTMLDivElement>(null);
  const packagesSectionRef = useRef<HTMLDivElement>(null);

  const minDateStr = useMemo(
    () => getMinDateIST(settings.minAdvanceDays ?? 2),
    [settings.minAdvanceDays]
  );

  // Detail modal state
  const [detailPkg, setDetailPkg] = useState<PhotographyPackageDTO | null>(null);

  // FAQ state
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // 5-Step Wizard state
  const [step, setStep] = useState<number>(1);
  const [selectedPkgCode, setSelectedPkgCode] = useState<string>(
    packages[0]?.code || "car-delivery"
  );

  const selectedPkg = useMemo(
    () => packages.find((p) => p.code === selectedPkgCode) || packages[0],
    [packages, selectedPkgCode]
  );

  // Package options
  const [selectedLocation, setSelectedLocation] = useState<string>(
    packages[0]?.locationPrices?.[0]?.location || "Vijayawada"
  );
  const [editingTierId, setEditingTierId] = useState<string>(
    packages.find((p) => p.code === "reel-editing")?.editingTiers?.[0]?.id ||
      "standard"
  );
  const [extraHours, setExtraHours] = useState<number>(0);
  const [cameraAddon, setCameraAddon] = useState<boolean>(false);

  // Step 2: Basic Details
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [sameAsMobile, setSameAsMobile] = useState(true);
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [additionalMessage, setAdditionalMessage] = useState("");

  // Step 3: Conditional Requirements
  // Pkg 1: Car Delivery
  const [carModel, setCarModel] = useState("");
  const [showroomName, setShowroomName] = useState("");
  const [songMode, setSongMode] = useState<"custom" | "suggest">("suggest");
  const [preferredSong, setPreferredSong] = useState("");

  // Pkg 2: Event
  const [eventType, setEventType] = useState("Birthday Celebration");
  const [venueAddress, setVenueAddress] = useState("");

  // Pkg 3: Personal & Couple
  const [shootCategory, setShootCategory] = useState("Single-Person / Hype Reel");
  const [spotMode, setSpotMode] = useState<"custom" | "suggest">("suggest");
  const [preferredSpot, setPreferredSpot] = useState("");

  // Pkg 4: Reel Editing
  const [driveLink, setDriveLink] = useState("");
  const [referenceLinks, setReferenceLinks] = useState("");
  const [videoDuration, setVideoDuration] = useState("30 – 60 seconds");
  const [textCaptionsLogos, setTextCaptionsLogos] = useState("");

  // Step 4: Date & Time
  const [preferredDate, setPreferredDate] = useState(minDateStr);
  const [preferredTime, setPreferredTime] = useState(
    settings.timeSlots?.[0] || "09:00 AM - 10:30 AM"
  );

  // Step 5: Payment & Submission
  const [paymentChoice, setPaymentChoice] = useState<"upi" | "whatsapp_assist">(
    settings.upiId ? "upi" : "whatsapp_assist"
  );
  const [upiTransactionId, setUpiTransactionId] = useState("");
  const [copiedUpi, setCopiedUpi] = useState(false);

  const [stepError, setStepError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [bookingResult, setBookingResult] = useState<BookingResult | null>(null);

  // Switch package cleanly and reset location / add-ons appropriately
  const handleSelectPackage = (code: string, scrollToForm = false, enableCamera = false) => {
    const pkg = packages.find((p) => p.code === code);
    if (!pkg) return;

    setSelectedPkgCode(code);
    setExtraHours(0);
    setStepError("");

    if (pkg.pricingType === "editing_tiered") {
      setCameraAddon(false);
      setEditingTierId(pkg.editingTiers?.[0]?.id || "standard");
      setSelectedLocation("Remote / Online (Google Drive)");
    } else {
      const validLoc = pkg.locationPrices.find((l) => l.location === selectedLocation);
      setSelectedLocation(
        validLoc ? validLoc.location : pkg.locationPrices?.[0]?.location || "Vijayawada"
      );
      if (enableCamera && pkg.allowCameraAddon) {
        setCameraAddon(true);
      }
    }

    if (scrollToForm) {
      setBookingResult(null);
      setStep(1);
      setTimeout(() => {
        bookingSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }
  };

  // Live Auto-Calculation (Business Logic)
  const pricing = useMemo(() => {
    if (!selectedPkg) {
      return {
        basePrice: 0,
        extraHoursCost: 0,
        cameraAddonCost: 0,
        totalAmount: 0,
        advanceAmount: 0,
        balanceAmount: 0,
        tierLabel: "",
      };
    }

    let basePrice = 0;
    let tierLabel = "";

    if (selectedPkg.pricingType === "editing_tiered") {
      const tier =
        selectedPkg.editingTiers?.find((t) => t.id === editingTierId) ||
        selectedPkg.editingTiers?.[0];
      basePrice = tier?.price || 600;
      tierLabel = tier?.label || "Standard Reel Edit";
    } else {
      const loc =
        selectedPkg.locationPrices?.find((l) => l.location === selectedLocation) ||
        selectedPkg.locationPrices?.[0];
      basePrice = loc?.price || 0;
    }

    const validExtra = selectedPkg.extraHourRate > 0 ? extraHours : 0;
    const extraHoursCost = validExtra * (selectedPkg.extraHourRate || 0);
    const cameraAddonCost =
      cameraAddon && selectedPkg.allowCameraAddon
        ? Number(settings.cameraAddonPrice ?? 2000)
        : 0;

    const totalAmount = basePrice + extraHoursCost + cameraAddonCost;
    const advPct = Number(settings.advancePercentage ?? 50);
    const advanceAmount = Math.round((totalAmount * advPct) / 100);
    const balanceAmount = totalAmount - advanceAmount;

    return {
      basePrice,
      extraHoursCost,
      cameraAddonCost,
      totalAmount,
      advanceAmount,
      balanceAmount,
      tierLabel,
    };
  }, [
    selectedPkg,
    selectedLocation,
    editingTierId,
    extraHours,
    cameraAddon,
    settings.cameraAddonPrice,
    settings.advancePercentage,
  ]);

  // Dynamic UPI URI locked to exact 50% advance amount
  const upiUri = useMemo(() => {
    if (!settings.upiId || pricing.advanceAmount <= 0) return "";
    const params = new URLSearchParams({
      pa: settings.upiId,
      pn: settings.upiPayeeName || "UXI TECH Photography",
      am: String(pricing.advanceAmount),
      cu: "INR",
      tn: `UXI ${selectedPkg?.title || "Shoot"} 50% Advance`,
    });
    return `upi://pay?${params.toString()}`;
  }, [settings.upiId, settings.upiPayeeName, pricing.advanceAmount, selectedPkg?.title]);

  const handleCopyUpi = () => {
    if (!settings.upiId) return;
    navigator.clipboard?.writeText(settings.upiId);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  // Step navigation with validation
  const handleNextStep = () => {
    setStepError("");

    if (step === 1) {
      if (!selectedPkg) {
        setStepError("Please choose a package to continue.");
        return;
      }
      if (selectedPkg.pricingType !== "editing_tiered" && !selectedLocation) {
        setStepError("Please select your shooting location.");
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (fullName.trim().length < 2) {
        setStepError("Please enter your full name.");
        return;
      }
      const cleanMob = mobile.replace(/\s+/g, "");
      if (cleanMob.length < 10) {
        setStepError("Please enter a valid 10-digit mobile number.");
        return;
      }
      const effectiveWa = sameAsMobile ? cleanMob : whatsapp.replace(/\s+/g, "");
      if (effectiveWa.length < 10) {
        setStepError("Please enter a valid 10-digit WhatsApp number.");
        return;
      }
      if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setStepError("Please enter a valid email address (or leave it blank).");
        return;
      }
      setStep(3);
      return;
    }

    if (step === 3) {
      if (selectedPkg?.code === "car-delivery") {
        if (!carModel.trim()) {
          setStepError("Please enter the car brand & model.");
          return;
        }
        if (!showroomName.trim()) {
          setStepError("Please enter the showroom name & area.");
          return;
        }
      } else if (selectedPkg?.code === "event-shoot") {
        if (!venueAddress.trim()) {
          setStepError("Please enter the event venue or address.");
          return;
        }
      } else if (selectedPkg?.code === "personal-couple") {
        if (spotMode === "custom" && !preferredSpot.trim()) {
          setStepError("Please enter your preferred shooting spot, or choose 'Suggest scenic spots'.");
          return;
        }
      } else if (selectedPkg?.code === "reel-editing") {
        if (driveLink.trim().length < 5) {
          setStepError("Please paste your Google Drive folder link containing the raw video clips.");
          return;
        }
      }
      setStep(4);
      return;
    }

    if (step === 4) {
      if (!preferredDate) {
        setStepError("Please select a preferred date.");
        return;
      }
      if (preferredDate < minDateStr) {
        setStepError(
          `Minimum ${settings.minAdvanceDays} days advance booking is required online (earliest: ${minDateStr}). For 1-day-before / urgent shoots, call ${settings.contactPhone1} or ${settings.contactPhone2}.`
        );
        return;
      }
      if (!preferredTime) {
        setStepError("Please choose a preferred time slot.");
        return;
      }
      setStep(5);
    }
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setStepError("");

    const activePaymentMethod = settings.upiId ? paymentChoice : "whatsapp_assist";
    if (activePaymentMethod === "upi" && upiTransactionId.trim().length < 6) {
      setStepError(
        "Please complete the 50% advance UPI transfer and enter your 12-digit UTR / Transaction ID."
      );
      return;
    }

    setSubmitting(true);
    try {
      const reqPayload: Record<string, any> = {};
      if (selectedPkg.code === "car-delivery") {
        reqPayload.carModel = carModel.trim();
        reqPayload.showroomName = showroomName.trim();
        reqPayload.songPreference =
          songMode === "suggest"
            ? "UXI Team Suggested Song"
            : preferredSong.trim() || "To be discussed";
      } else if (selectedPkg.code === "event-shoot") {
        reqPayload.eventType = eventType;
        reqPayload.venueAddress = venueAddress.trim();
        reqPayload.songPreference = preferredSong.trim() || "UXI Team Suggested";
      } else if (selectedPkg.code === "personal-couple") {
        reqPayload.shootCategory = shootCategory;
        reqPayload.shootingSpot =
          spotMode === "suggest"
            ? "Suggest scenic parks & spots"
            : preferredSpot.trim();
        reqPayload.songPreference = preferredSong.trim() || "To be discussed";
      } else if (selectedPkg.code === "reel-editing") {
        reqPayload.driveLink = driveLink.trim();
        reqPayload.referenceLinks = referenceLinks.trim();
        reqPayload.songPreference = preferredSong.trim() || "Editor Choice";
        reqPayload.videoDuration = videoDuration;
        reqPayload.textCaptionsLogos = textCaptionsLogos.trim();
      }

      const res = await fetch("/api/photography/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packageCode: selectedPkg.code,
          fullName: fullName.trim(),
          mobile: mobile.trim(),
          whatsapp: (sameAsMobile ? mobile : whatsapp).trim(),
          email: email.trim(),
          location:
            selectedPkg.pricingType === "editing_tiered"
              ? "Remote / Online (Google Drive)"
              : selectedLocation,
          additionalMessage: additionalMessage.trim(),
          preferredDate,
          preferredTime,
          extraHours: selectedPkg.extraHourRate > 0 ? extraHours : 0,
          cameraAddonSelected: cameraAddon && selectedPkg.allowCameraAddon,
          editingTierId:
            selectedPkg.pricingType === "editing_tiered" ? editingTierId : undefined,
          requirements: reqPayload,
          paymentMethod: activePaymentMethod,
          upiTransactionId: upiTransactionId.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to submit booking");
      }

      setBookingResult(data.booking);
      bookingSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err: any) {
      setStepError(err.message || "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const buildWhatsappConfirmUrl = (res: BookingResult) => {
    const waNum = (settings.whatsappNumber || "919391781748").replace(/[^\d]/g, "");
    const lines = [
      `Hi UXI TECH Photography! 📸`,
      `Booking Reference: *${res.bookingCode}*`,
      `Package: ${res.packageTitle}`,
      `Location: ${res.location}`,
      `Date & Slot: ${res.preferredDate} | ${res.preferredTime}`,
      `Total Amount: ${formatINR(res.totalAmount)}`,
      `50% Advance: ${formatINR(res.advanceAmount)}`,
      `Remaining Balance: ${formatINR(res.balanceAmount)}`,
      res.upiTransactionId
        ? `UPI UTR / Ref: ${res.upiTransactionId}`
        : `Payment: Ready to send 50% advance via UPI`,
      `Name: ${fullName} (${mobile})`,
    ];
    return `https://wa.me/${waNum}?text=${encodeURIComponent(lines.join("\n"))}`;
  };

  const tel1 = settings.contactPhone1.replace(/\s+/g, "");
  const tel2 = settings.contactPhone2.replace(/\s+/g, "");

  return (
    <div className="min-h-screen bg-[#FFFDF9] text-[#171717]">
      {/* ================================================================ */}
      {/* 1. HERO SECTION                                                  */}
      {/* ================================================================ */}
      <section className="relative pt-28 sm:pt-36 pb-16 sm:pb-24 overflow-hidden canvas-radial-glow border-b border-[#EAEAE7]">
        <div className="absolute inset-0 canvas-grid opacity-55 pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-x-12 lg:gap-y-6 items-start">
            {/* Block A: Hero Headline & Description */}
            <div className="lg:col-span-7 lg:col-start-1 lg:row-start-1 space-y-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge variant="blue">UXI SERVICES</Badge>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ECFDF3] border border-[#ABEFC6] text-[#027A48] text-[11px] font-bold uppercase tracking-wider">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
                  Online Booking Available
                </span>
              </div>

              <h1 className="text-4xl sm:text-6xl font-black tracking-[-0.03em] text-[#171717] leading-[1.03]">
                Photography &amp;{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#2C72B2] via-[#1D68BD] to-[#2563EB]">
                  Reel Shoots.
                </span>
              </h1>

              <p className="text-base sm:text-xl text-[#6F6F6F] max-w-2xl leading-relaxed">
                Capture your special moments. Turn your ideas into high-impact creative reels —
                from luxury car deliveries and birthdays to couple shoots and pro Instagram reel
                editing across Vijayawada, Mangalagiri, Gannavaram &amp; Guntur.
              </p>
            </div>

            {/* Block B: Transparent Regional Pricing FIRST (Mobile top below intro, Desktop right column) */}
            <div className="lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:row-span-2 space-y-4">
              <div className="p-5 sm:p-6 rounded-3xl bg-white border border-[#EAEAE7] shadow-uxi-md space-y-5">
                <div className="flex items-center justify-between border-b border-[#EAEAE7] pb-4">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#2C72B2] font-bold block">
                      4 Curated Packages
                    </span>
                    <h2 className="text-base sm:text-lg font-extrabold text-[#171717] mt-0.5">
                      Transparent Regional Pricing
                    </h2>
                  </div>
                  <Badge variant="neutral">AP</Badge>
                </div>

                <div className="space-y-2.5">
                  {packages.map((pkg) => {
                    const imgSrc = getPackageImage(pkg.code);
                    return (
                      <button
                        key={pkg.code}
                        type="button"
                        onClick={() => handleSelectPackage(pkg.code, true)}
                        className="w-full text-left p-2.5 sm:p-3 rounded-2xl bg-[#FAFAF8] hover:bg-[#EBF3FA]/50 border border-[#EAEAE7] hover:border-[#2C72B2]/40 transition-all flex items-center justify-between gap-3 group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-14 h-11 sm:w-16 sm:h-12 rounded-xl overflow-hidden border border-[#EAEAE7] bg-[#F5F5F3] shrink-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={imgSrc}
                              alt={pkg.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-[#171717] group-hover:text-[#2C72B2] transition-colors leading-snug">
                              {pkg.numberLabel}. {pkg.title}
                            </p>
                            <p className="text-[11px] text-[#6F6F6F] truncate mt-0.5">
                              {pkg.durationLabel} · {pkg.deliveryLabel}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-xs font-mono font-extrabold text-[#171717] block whitespace-nowrap">
                            {getStartingPrice(pkg)}
                          </span>
                          <span className="text-[10px] font-mono text-[#2C72B2] font-semibold">
                            Book →
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Urgent / 1-Day Before / Other Events Direct Contact Banner */}
              <div className="p-5 rounded-3xl bg-[#EBF3FA] border border-[#D5E7F7] space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white text-[#2C72B2] border border-[#D5E7F7] flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#171717]">
                      1-Day Urgent Shoot or Custom Event?
                    </p>
                    <p className="text-xs text-[#555555] leading-relaxed">
                      Need a shoot within 24 hours (1 day before), full-day wedding, or other
                      event requirements? Contact our shoot coordinators directly:
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={`tel:${tel1}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#D5E7F7] hover:border-[#2C72B2] text-xs font-mono font-bold text-[#171717] transition-colors shadow-xs"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#2C72B2]" />
                    {settings.contactPhone1}
                  </a>
                  <a
                    href={`tel:${tel2}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#D5E7F7] hover:border-[#2C72B2] text-xs font-mono font-bold text-[#171717] transition-colors shadow-xs"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#2C72B2]" />
                    {settings.contactPhone2}
                  </a>
                </div>
              </div>
            </div>

            {/* Block C: Advance Payment, Booking Rules & CTAs (Comes AFTER prices on mobile!) */}
            <div className="lg:col-span-7 lg:col-start-1 lg:row-start-2 space-y-6">
              {/* Key Business Rule Highlights */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-white border border-[#EAEAE7] shadow-xs">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#2C72B2] font-bold block">
                    Instant Confirmation
                  </span>
                  <p className="text-sm font-extrabold text-[#171717] mt-0.5">
                    Pay {settings.advancePercentage}% Advance
                  </p>
                  <p className="text-[11px] text-[#6F6F6F]">For any selected package</p>
                </div>

                <div className="p-3.5 rounded-2xl bg-white border border-[#EAEAE7] shadow-xs">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#2C72B2] font-bold block">
                    Booking Rule
                  </span>
                  <p className="text-sm font-extrabold text-[#171717] mt-0.5">
                    Min {settings.minAdvanceDays} Days Advance
                  </p>
                  <p className="text-[11px] text-[#6F6F6F]">Required for online slots</p>
                </div>

                <div className="p-3.5 rounded-2xl bg-white border border-[#EAEAE7] shadow-xs">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#2C72B2] font-bold block">
                    Pro Upgrade
                  </span>
                  <p className="text-sm font-extrabold text-[#171717] mt-0.5">
                    Nikon Z6 Add-on
                  </p>
                  <p className="text-[11px] text-[#6F6F6F]">
                    +{formatINR(settings.cameraAddonPrice)} on any shoot
                  </p>
                </div>
              </div>

              {/* Hero CTAs */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <Button
                  size="lg"
                  variant="primary"
                  onClick={() =>
                    bookingSectionRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    })
                  }
                  className="w-full sm:w-auto justify-center"
                >
                  BOOK YOUR SHOOT
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  arrowDirection="down"
                  onClick={() =>
                    packagesSectionRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    })
                  }
                  className="w-full sm:w-auto justify-center"
                >
                  EXPLORE PACKAGES
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* 2. AVAILABLE PACKAGES + NIKON Z6 ADD-ON                          */}
      {/* ================================================================ */}
      <section
        ref={packagesSectionRef}
        id="packages"
        className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-3xl space-y-3 mb-12">
          <Badge variant="blue">01 — Packages &amp; Rates</Badge>
          <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-[#171717]">
            Choose Your Shoot or Editing Package
          </h2>
          <p className="text-sm sm:text-base text-[#6F6F6F]">
            Every package includes transparent pricing and instant 50% advance slot confirmation.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {packages.map((pkg) => {
            const imgSrc = getPackageImage(pkg.code);
            return (
              <div
                key={pkg.code}
                className="overflow-hidden rounded-3xl bg-white border border-[#EAEAE7] hover:border-[#2C72B2]/45 shadow-uxi-sm hover:shadow-uxi-md transition-all flex flex-col justify-between group"
              >
                <div>
                  {/* Real Editorial Cover Photograph */}
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#F5F5F3] border-b border-[#EAEAE7]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imgSrc}
                      alt={pkg.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
                    <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between gap-2">
                      <span className="px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-md text-[#171717] text-[10px] font-mono font-extrabold uppercase tracking-wider shadow-xs">
                        Package {pkg.numberLabel}
                      </span>
                      {pkg.badge && (
                        <span className="px-2.5 py-1 rounded-full bg-[#ECFDF3]/95 backdrop-blur-md border border-[#ABEFC6] text-[#027A48] text-[10px] font-mono font-bold uppercase shadow-xs">
                          {pkg.badge}
                        </span>
                      )}
                    </div>
                    <div className="absolute bottom-3.5 left-4 right-4">
                      <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight drop-shadow-xs">
                        {pkg.title}
                      </h3>
                    </div>
                  </div>

                  <div className="p-6 sm:p-7 space-y-5">
                    <p className="text-xs font-mono uppercase tracking-wider text-[#2C72B2] font-bold">
                      {pkg.subtitle}
                    </p>

                  {/* Feature bullets */}
                  <ul className="space-y-2">
                    {pkg.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2.5 text-sm text-[#4A4A4A]"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#2C72B2] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Location or Editing Tier Price Table */}
                  <div className="rounded-2xl bg-[#FAFAF8] border border-[#EAEAE7] overflow-hidden">
                    <div className="px-4 py-2.5 bg-[#F5F5F3] border-b border-[#EAEAE7] flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#6F6F6F] font-bold">
                      <span>
                        {pkg.pricingType === "editing_tiered"
                          ? "Editing Complexity"
                          : "Location"}
                      </span>
                      <span>Price</span>
                    </div>
                    <div className="divide-y divide-[#EAEAE7]">
                      {pkg.pricingType === "editing_tiered"
                        ? pkg.editingTiers.map((tier) => (
                            <div
                              key={tier.id}
                              className="px-4 py-2.5 flex items-center justify-between text-xs sm:text-sm"
                            >
                              <span className="font-semibold text-[#171717]">
                                {tier.label}
                              </span>
                              <span className="font-mono font-extrabold text-[#171717]">
                                {formatINR(tier.price)}
                              </span>
                            </div>
                          ))
                        : pkg.locationPrices.map((lp) => (
                            <div
                              key={lp.location}
                              className="px-4 py-2.5 flex items-center justify-between text-xs sm:text-sm"
                            >
                              <span className="font-medium text-[#171717] flex items-center gap-1.5">
                                <MapPin className="w-3.5 h-3.5 text-[#8E8E8E]" />
                                {lp.location}
                              </span>
                              <span className="font-mono font-extrabold text-[#171717]">
                                {formatINR(lp.price)}
                              </span>
                            </div>
                          ))}
                    </div>
                  </div>

                  {/* Extra metadata row */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#6F6F6F]">
                    <span className="px-2.5 py-1 rounded-lg bg-[#FAFAF8] border border-[#EAEAE7] flex items-center gap-1">
                      <Clock className="w-3 h-3 text-[#2C72B2]" />
                      {pkg.durationLabel}
                    </span>
                    {pkg.extraHourRate > 0 && (
                      <span className="px-2.5 py-1 rounded-lg bg-[#EBF3FA] border border-[#D5E7F7] text-[#2C72B2] font-semibold">
                        Extra Hour: +{formatINR(pkg.extraHourRate)}/hr
                      </span>
                    )}
                    <span className="px-2.5 py-1 rounded-lg bg-[#ECFDF3] border border-[#ABEFC6] text-[#027A48] font-semibold">
                      {settings.advancePercentage}% Advance Applicable
                    </span>
                  </div>
                </div>
                </div>

                {/* Actions: View Details + Book Now */}
                <div className="px-6 sm:px-7 pb-6 sm:pb-7 pt-4 border-t border-[#EAEAE7] flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setDetailPkg(pkg)}
                    className="px-4 py-2.5 rounded-full bg-[#FAFAF8] hover:bg-[#F5F5F3] border border-[#EAEAE7] text-xs font-bold uppercase tracking-wider text-[#171717] transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Info className="w-3.5 h-3.5 text-[#2C72B2]" />
                    <span>View Details</span>
                  </button>

                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => handleSelectPackage(pkg.code, true)}
                    className="flex-1 justify-center"
                  >
                    BOOK NOW
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Optional Pro Camera Add-on Highlight Card */}
        <div className="mt-8 p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-[#171717] to-[#1F2937] text-white border border-[#2C72B2]/30 shadow-uxi-md flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="w-28 h-22 sm:w-32 sm:h-24 rounded-2xl overflow-hidden bg-white border border-white/15 shrink-0 shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/photography/nikon-z6.jpg"
                alt={settings.cameraAddonName}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-1.5">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-[#38BDF8] text-[10px] font-mono uppercase tracking-wider font-bold">
                Optional Add-on · Any Shooting Package
              </span>
              <h3 className="text-xl sm:text-2xl font-black tracking-tight">
                {settings.cameraAddonName}
              </h3>
              <p className="text-xs sm:text-sm text-white/75 max-w-xl leading-relaxed">
                {settings.cameraAddonDescription}
              </p>
            </div>
          </div>

          <div className="flex flex-row md:flex-col items-center md:items-end justify-between w-full md:w-auto gap-3 shrink-0">
            <div className="md:text-right">
              <span className="text-3xl font-black font-mono text-[#34D399]">
                +{formatINR(settings.cameraAddonPrice)}
              </span>
              <span className="block text-[11px] font-mono text-white/60">
                Additional per package
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setCameraAddon(true);
                if (selectedPkg?.code === "reel-editing") {
                  handleSelectPackage("car-delivery", true, true);
                } else {
                  bookingSectionRef.current?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  });
                }
              }}
              className="px-4 py-2 rounded-full bg-white text-[#171717] hover:bg-[#EBF3FA] text-xs font-bold uppercase tracking-wider transition-colors"
            >
              Add to Shoot +
            </button>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* 3. PACKAGE COMPARISON & PRICING TABLE                            */}
      {/* ================================================================ */}
      <section className="py-16 bg-[#FAFAF8] border-y border-[#EAEAE7]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-2 mb-10">
            <Badge variant="neutral">02 — Side-by-Side</Badge>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-[#171717]">
              Package Comparison &amp; Pricing
            </h2>
            <p className="text-sm text-[#6F6F6F]">
              Compare base pricing across regions, shoot durations, and add-on eligibility at a glance.
            </p>
          </div>

          <div className="overflow-x-auto rounded-3xl bg-white border border-[#EAEAE7] shadow-xs">
            <table className="w-full text-left border-collapse min-w-[720px]">
              <thead>
                <tr className="bg-[#F5F5F3] border-b border-[#EAEAE7] text-[11px] font-mono uppercase tracking-wider text-[#6F6F6F]">
                  <th className="py-4 px-5">Package</th>
                  <th className="py-4 px-4">Duration</th>
                  <th className="py-4 px-4">Vijayawada</th>
                  <th className="py-4 px-4">Mangalagiri / Gannavaram</th>
                  <th className="py-4 px-4">Guntur</th>
                  <th className="py-4 px-4">Extra Hour</th>
                  <th className="py-4 px-4">Nikon Z6</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEAE7] text-sm">
                {packages.map((pkg) => {
                  const vja = pkg.locationPrices?.find((l) =>
                    l.location.toLowerCase().includes("vijayawada")
                  );
                  const mg = pkg.locationPrices?.find((l) =>
                    l.location.toLowerCase().includes("mangalagiri")
                  );
                  const gnt = pkg.locationPrices?.find((l) =>
                    l.location.toLowerCase().includes("guntur")
                  );

                  return (
                    <tr
                      key={pkg.code}
                      className="hover:bg-[#FAFAF8] transition-colors"
                    >
                      <td className="py-4 px-5">
                        <p className="font-bold text-[#171717]">{pkg.title}</p>
                        <p className="text-[11px] text-[#6F6F6F]">{pkg.deliveryLabel}</p>
                      </td>
                      <td className="py-4 px-4 text-xs font-mono text-[#4A4A4A]">
                        {pkg.durationLabel}
                      </td>
                      {pkg.pricingType === "editing_tiered" ? (
                        <td
                          colSpan={3}
                          className="py-4 px-4 text-xs font-mono font-bold text-[#027A48]"
                        >
                          {getStartingPrice(pkg)} / Reel (Online via Google Drive — Any Location)
                        </td>
                      ) : (
                        <>
                          <td className="py-4 px-4 font-mono font-bold text-[#171717]">
                            {vja ? formatINR(vja.price) : "—"}
                          </td>
                          <td className="py-4 px-4 font-mono font-bold text-[#171717]">
                            {mg ? formatINR(mg.price) : "—"}
                          </td>
                          <td className="py-4 px-4 font-mono font-bold text-[#171717]">
                            {gnt ? formatINR(gnt.price) : "On Request"}
                          </td>
                        </>
                      )}
                      <td className="py-4 px-4 text-xs font-mono text-[#6F6F6F]">
                        {pkg.extraHourRate > 0
                          ? `${formatINR(pkg.extraHourRate)}/hr`
                          : "Fixed"}
                      </td>
                      <td className="py-4 px-4 text-xs font-mono">
                        {pkg.allowCameraAddon ? (
                          <span className="text-[#2C72B2] font-bold">
                            +{formatINR(settings.cameraAddonPrice)}
                          </span>
                        ) : (
                          <span className="text-[#8E8E8E]">N/A</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* 4. HOW BOOKING WORKS                                             */}
      {/* ================================================================ */}
      <section className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-2 mb-10">
          <Badge variant="blue">03 — How Booking Works</Badge>
          <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-[#171717]">
            Confirmed in 5 Simple Steps
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            {
              num: "01",
              title: "Select Package",
              desc: "Pick one of our 4 packages, location, extra hours & optional Nikon Z6.",
            },
            {
              num: "02",
              title: "Basic Details",
              desc: "Enter your name, mobile number & WhatsApp contact.",
            },
            {
              num: "03",
              title: "Shoot / Edit Brief",
              desc: "Answer quick tailored questions for your chosen shoot or editing clips.",
            },
            {
              num: "04",
              title: "Date & Slot",
              desc: `Book minimum ${settings.minAdvanceDays} days in advance (call us for 1-day urgent shoots).`,
            },
            {
              num: "05",
              title: `Pay ${settings.advancePercentage}% Advance`,
              desc: "View exact auto-calculated quotation, pay 50% advance & lock your slot!",
            },
          ].map((item) => (
            <div
              key={item.num}
              className="p-5 rounded-2xl bg-white border border-[#EAEAE7] shadow-xs space-y-2.5"
            >
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#EBF3FA] text-[#2C72B2] font-mono text-xs font-extrabold border border-[#D5E7F7]">
                {item.num}
              </span>
              <h3 className="text-sm font-extrabold text-[#171717]">{item.title}</h3>
              <p className="text-xs text-[#6F6F6F] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ================================================================ */}
      {/* 5 & 6. DYNAMIC 5-STEP BOOKING FORM + 50% ADVANCE & CONFIRMATION  */}
      {/* ================================================================ */}
      <section
        ref={bookingSectionRef}
        id="booking-form"
        className="py-16 sm:py-24 bg-[#FAFAF8] border-y border-[#EAEAE7]"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto space-y-3 mb-10">
            <Badge variant="blue">04 — Online Slot Reservation</Badge>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-[#171717]">
              Book Your Shoot Today
            </h2>
            <p className="text-sm sm:text-base text-[#6F6F6F]">
              Dynamic quotation &amp; {settings.advancePercentage}% advance calculator — updates
              instantly as you customize your package.
            </p>
          </div>

          {/* CONFIRMATION SCREEN */}
          {bookingResult ? (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-6 sm:p-10 rounded-3xl bg-white border border-[#ABEFC6] shadow-uxi-md space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#EAEAE7]">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#ECFDF3] border border-[#ABEFC6] flex items-center justify-center text-[#027A48]">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#027A48] font-bold">
                      Booking Submitted Successfully
                    </span>
                    <h3 className="text-2xl font-black text-[#171717]">
                      Reference ID: {bookingResult.bookingCode}
                    </h3>
                  </div>
                </div>
                <span className="px-3.5 py-1.5 rounded-full bg-[#EBF3FA] border border-[#D5E7F7] text-[#2C72B2] text-xs font-mono font-bold uppercase self-start sm:self-center">
                  {bookingResult.upiTransactionId
                    ? "50% Advance Submitted · Verifying"
                    : "Pending 50% Advance"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-2xl bg-[#FAFAF8] border border-[#EAEAE7] space-y-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#8E8E8E] block">
                    Booking Summary
                  </span>
                  <p className="font-extrabold text-[#171717]">
                    {bookingResult.packageTitle}
                  </p>
                  <p className="text-xs text-[#6F6F6F]">
                    Location: <strong className="text-[#171717]">{bookingResult.location}</strong>
                  </p>
                  <p className="text-xs text-[#6F6F6F]">
                    Date &amp; Slot:{" "}
                    <strong className="text-[#171717]">
                      {bookingResult.preferredDate} · {bookingResult.preferredTime}
                    </strong>
                  </p>
                  {bookingResult.upiTransactionId && (
                    <p className="text-xs text-[#6F6F6F]">
                      UPI UTR Ref:{" "}
                      <strong className="font-mono text-[#2C72B2]">
                        {bookingResult.upiTransactionId}
                      </strong>
                    </p>
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-[#ECFDF3]/60 border border-[#ABEFC6] space-y-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#027A48] block">
                    Payment Breakdown
                  </span>
                  <div className="flex justify-between text-xs text-[#4A4A4A]">
                    <span>Total Booking Amount</span>
                    <span className="font-mono font-bold">
                      {formatINR(bookingResult.totalAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-extrabold text-[#027A48]">
                    <span>{settings.advancePercentage}% Advance</span>
                    <span className="font-mono">{formatINR(bookingResult.advanceAmount)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-[#4A4A4A] pt-1 border-t border-[#ABEFC6]">
                    <span>Remaining Balance (On Shoot / Delivery)</span>
                    <span className="font-mono font-bold">
                      {formatINR(bookingResult.balanceAmount)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                <a
                  href={buildWhatsappConfirmUrl(bookingResult)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-sm"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Send Booking Confirmation on WhatsApp</span>
                </a>

                <button
                  type="button"
                  onClick={() => {
                    setBookingResult(null);
                    setStep(1);
                    setUpiTransactionId("");
                  }}
                  className="px-6 py-3.5 rounded-full bg-[#FAFAF8] border border-[#EAEAE7] hover:border-[#2C72B2] text-xs font-bold uppercase tracking-wider text-[#171717] transition-colors"
                >
                  Book Another Shoot
                </button>
              </div>
            </motion.div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Main 5-Step Wizard Card */}
              <div className="lg:col-span-8 p-5 sm:p-8 rounded-3xl bg-white border border-[#EAEAE7] shadow-uxi-sm">
                {/* Stepper Header */}
                <div className="flex items-center justify-between gap-2 pb-6 mb-6 border-b border-[#EAEAE7] overflow-x-auto">
                  {[
                    { id: 1, label: "Package" },
                    { id: 2, label: "Details" },
                    { id: 3, label: "Requirements" },
                    { id: 4, label: "Date & Slot" },
                    { id: 5, label: "Review & Pay" },
                  ].map((s) => {
                    const isActive = step === s.id;
                    const isDone = step > s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          if (s.id < step) {
                            setStepError("");
                            setStep(s.id);
                          }
                        }}
                        className={`flex items-center gap-2 shrink-0 text-left transition-opacity ${
                          s.id <= step ? "cursor-pointer" : "cursor-default opacity-50"
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-mono font-bold transition-all ${
                            isDone
                              ? "bg-[#027A48] text-white"
                              : isActive
                              ? "bg-[#171717] text-white ring-4 ring-[#EBF3FA]"
                              : "bg-[#F5F5F3] text-[#8E8E8E]"
                          }`}
                        >
                          {isDone ? <Check className="w-3.5 h-3.5" /> : s.id}
                        </span>
                        <span
                          className={`text-xs font-bold hidden sm:inline ${
                            isActive ? "text-[#171717]" : "text-[#6F6F6F]"
                          }`}
                        >
                          {s.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {stepError && (
                  <div className="mb-5 p-3.5 rounded-2xl bg-[#FEE4E2] border border-[#FECDCA] text-xs text-[#B42318] flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{stepError}</span>
                  </div>
                )}

                <form onSubmit={handleSubmitBooking}>
                  {/* ================= STEP 1: SELECT PACKAGE ================= */}
                  {step === 1 && (
                    <div className="space-y-6">
                      <div>
                        <span className="text-[11px] font-mono uppercase tracking-wider text-[#2C72B2] font-bold">
                          Step 1 of 5
                        </span>
                        <h3 className="text-xl font-black text-[#171717] mt-0.5">
                          Select Your Package &amp; Options
                        </h3>
                      </div>

                      {/* 4 Package selector cards */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {packages.map((pkg) => {
                          const imgSrc = getPackageImage(pkg.code);
                          const isSelected = selectedPkg?.code === pkg.code;
                          return (
                            <button
                              key={pkg.code}
                              type="button"
                              onClick={() => handleSelectPackage(pkg.code, false)}
                              className={`text-left p-3.5 rounded-2xl border transition-all flex items-center gap-3 ${
                                isSelected
                                  ? "bg-[#EBF3FA]/70 border-[#2C72B2] ring-2 ring-[#2C72B2]/15"
                                  : "bg-[#FAFAF8] border-[#EAEAE7] hover:border-[#2C72B2]/40"
                              }`}
                            >
                              <div className="w-14 h-14 rounded-xl overflow-hidden border border-[#EAEAE7] bg-white shrink-0">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={imgSrc}
                                  alt={pkg.title}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-mono uppercase text-[#2C72B2] font-bold">
                                    Package {pkg.numberLabel}
                                  </span>
                                  <span className="text-xs font-mono font-extrabold text-[#171717]">
                                    {getStartingPrice(pkg)}
                                  </span>
                                </div>
                                <p className="text-xs sm:text-sm font-extrabold text-[#171717] mt-0.5 leading-snug">
                                  {pkg.title}
                                </p>
                                <p className="text-[11px] text-[#6F6F6F] truncate">
                                  {pkg.durationLabel}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Location Selector (for Packages 1, 2, 3) OR Editing Tier (for Package 4) */}
                      {selectedPkg?.pricingType === "editing_tiered" ? (
                        <div className="space-y-2.5">
                          <label className="block text-xs font-mono uppercase tracking-wider text-[#6F6F6F] font-bold">
                            Select Editing Tier (Per Reel) *
                          </label>
                          <div className="space-y-2">
                            {selectedPkg.editingTiers.map((tier) => {
                              const active = editingTierId === tier.id;
                              return (
                                <button
                                  key={tier.id}
                                  type="button"
                                  onClick={() => setEditingTierId(tier.id)}
                                  className={`w-full text-left p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-all ${
                                    active
                                      ? "bg-[#EBF3FA]/60 border-[#2C72B2]"
                                      : "bg-[#FAFAF8] border-[#EAEAE7] hover:border-[#2C72B2]/40"
                                  }`}
                                >
                                  <div>
                                    <p className="text-sm font-bold text-[#171717]">
                                      {tier.label}
                                    </p>
                                    <p className="text-xs text-[#6F6F6F] mt-0.5">
                                      {tier.description}
                                    </p>
                                  </div>
                                  <span className="text-sm font-mono font-black text-[#171717] shrink-0">
                                    {formatINR(tier.price)}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          <label className="block text-xs font-mono uppercase tracking-wider text-[#6F6F6F] font-bold">
                            Select Shooting Location / Area *
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            {selectedPkg?.locationPrices.map((lp) => {
                              const active = selectedLocation === lp.location;
                              return (
                                <button
                                  key={lp.location}
                                  type="button"
                                  onClick={() => setSelectedLocation(lp.location)}
                                  className={`p-3.5 rounded-2xl border text-left transition-all ${
                                    active
                                      ? "bg-[#EBF3FA]/70 border-[#2C72B2]"
                                      : "bg-[#FAFAF8] border-[#EAEAE7] hover:border-[#2C72B2]/40"
                                  }`}
                                >
                                  <span className="text-xs font-bold text-[#171717] block">
                                    {lp.location}
                                  </span>
                                  <span className="text-base font-mono font-black text-[#2C72B2] mt-0.5 block">
                                    {formatINR(lp.price)}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Extra Shooting Hours (for Packages 2 & 3) */}
                      {selectedPkg && selectedPkg.extraHourRate > 0 && (
                        <div className="p-4 rounded-2xl bg-[#FAFAF8] border border-[#EAEAE7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-bold text-[#171717]">
                              Additional Shooting Hours (Optional)
                            </p>
                            <p className="text-xs text-[#6F6F6F]">
                              +{formatINR(selectedPkg.extraHourRate)} per additional hour
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setExtraHours((h) => Math.max(0, h - 1))}
                              className="w-9 h-9 rounded-xl bg-white border border-[#EAEAE7] flex items-center justify-center text-[#171717] hover:border-[#2C72B2]"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="font-mono font-extrabold text-sm w-14 text-center">
                              +{extraHours} hr
                            </span>
                            <button
                              type="button"
                              onClick={() => setExtraHours((h) => Math.min(8, h + 1))}
                              className="w-9 h-9 rounded-xl bg-white border border-[#EAEAE7] flex items-center justify-center text-[#171717] hover:border-[#2C72B2]"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Optional Nikon Z6 Pro Camera Add-on */}
                      {selectedPkg?.allowCameraAddon && (
                        <label
                          className={`p-4 rounded-2xl border flex items-center justify-between gap-4 cursor-pointer transition-all ${
                            cameraAddon
                              ? "bg-[#EBF3FA]/60 border-[#2C72B2]"
                              : "bg-[#FAFAF8] border-[#EAEAE7] hover:border-[#2C72B2]/40"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={cameraAddon}
                              onChange={(e) => setCameraAddon(e.target.checked)}
                              className="w-4 h-4 rounded text-[#2C72B2] focus:ring-[#2C72B2] shrink-0"
                            />
                            <div className="w-12 h-10 rounded-lg overflow-hidden border border-[#EAEAE7] bg-white shrink-0">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src="/photography/nikon-z6.jpg"
                                alt={settings.cameraAddonName}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div>
                              <p className="text-sm font-extrabold text-[#171717]">
                                {settings.cameraAddonName} Add-on
                              </p>
                              <p className="text-xs text-[#6F6F6F] mt-0.5">
                                Upgrade to full-frame professional mirrorless cinema &amp; portrait
                                quality.
                              </p>
                            </div>
                          </div>
                          <span className="text-sm font-mono font-black text-[#027A48] shrink-0">
                            +{formatINR(settings.cameraAddonPrice)}
                          </span>
                        </label>
                      )}
                    </div>
                  )}

                  {/* ================= STEP 2: BASIC DETAILS ================= */}
                  {step === 2 && (
                    <div className="space-y-5">
                      <div>
                        <span className="text-[11px] font-mono uppercase tracking-wider text-[#2C72B2] font-bold">
                          Step 2 of 5
                        </span>
                        <h3 className="text-xl font-black text-[#171717] mt-0.5">
                          Your Contact Details
                        </h3>
                        <p className="text-xs text-[#6F6F6F] mt-1">
                          Mobile &amp; WhatsApp are our primary channels for shoot coordination and
                          reel delivery. Email is optional.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1.5">
                            Full Name *
                          </label>
                          <input
                            type="text"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Enter your full name"
                            className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1.5">
                            Mobile Number *
                          </label>
                          <input
                            type="tel"
                            value={mobile}
                            onChange={(e) => setMobile(e.target.value)}
                            placeholder="+91 98765 43210"
                            className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="block text-xs font-mono uppercase text-[#6F6F6F]">
                              WhatsApp Number *
                            </label>
                            <label className="inline-flex items-center gap-1.5 text-[11px] text-[#2C72B2] font-semibold cursor-pointer">
                              <input
                                type="checkbox"
                                checked={sameAsMobile}
                                onChange={(e) => setSameAsMobile(e.target.checked)}
                                className="rounded text-[#2C72B2]"
                              />
                              Same as mobile
                            </label>
                          </div>
                          <input
                            type="tel"
                            disabled={sameAsMobile}
                            value={sameAsMobile ? mobile : whatsapp}
                            onChange={(e) => setWhatsapp(e.target.value)}
                            placeholder="+91 98765 43210"
                            className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] disabled:opacity-60 focus:outline-none focus:border-[#2C72B2]"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1.5">
                            Email Address (Optional)
                          </label>
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="yourname@example.com"
                            className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1.5">
                            Additional Message / Special Notes (Optional)
                          </label>
                          <textarea
                            rows={2}
                            value={additionalMessage}
                            onChange={(e) => setAdditionalMessage(e.target.value)}
                            placeholder="Any specific instructions or ideas you'd like us to know..."
                            className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ================= STEP 3: DYNAMIC REQUIREMENTS ================= */}
                  {step === 3 && (
                    <div className="space-y-5">
                      <div>
                        <span className="text-[11px] font-mono uppercase tracking-wider text-[#2C72B2] font-bold">
                          Step 3 of 5 · Tailored for {selectedPkg?.title}
                        </span>
                        <h3 className="text-xl font-black text-[#171717] mt-0.5">
                          {selectedPkg?.code === "reel-editing"
                            ? "Editing Clips & Style Requirements"
                            : "Shoot Details & Preferences"}
                        </h3>
                      </div>

                      {/* PACKAGE 1: CAR DELIVERY */}
                      {selectedPkg?.code === "car-delivery" && (
                        <div className="space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1.5">
                                Car Brand &amp; Model *
                              </label>
                              <input
                                type="text"
                                value={carModel}
                                onChange={(e) => setCarModel(e.target.value)}
                                placeholder="e.g. Mahindra XUV700 / Hyundai Creta"
                                className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1.5">
                                Showroom Name &amp; Area *
                              </label>
                              <input
                                type="text"
                                value={showroomName}
                                onChange={(e) => setShowroomName(e.target.value)}
                                placeholder="e.g. Jasper Tata, Benz Circle"
                                className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                              />
                            </div>
                          </div>

                          <div className="space-y-2.5">
                            <label className="block text-xs font-mono uppercase text-[#6F6F6F]">
                              Reel Music / Song Preference
                            </label>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <button
                                type="button"
                                onClick={() => setSongMode("suggest")}
                                className={`p-3 rounded-xl border text-xs font-bold text-left ${
                                  songMode === "suggest"
                                    ? "bg-[#EBF3FA] border-[#2C72B2] text-[#2C72B2]"
                                    : "bg-[#FAFAF8] border-[#EAEAE7] text-[#6F6F6F]"
                                }`}
                              >
                                Let UXI Suggest a Trending Song
                              </button>
                              <button
                                type="button"
                                onClick={() => setSongMode("custom")}
                                className={`p-3 rounded-xl border text-xs font-bold text-left ${
                                  songMode === "custom"
                                    ? "bg-[#EBF3FA] border-[#2C72B2] text-[#2C72B2]"
                                    : "bg-[#FAFAF8] border-[#EAEAE7] text-[#6F6F6F]"
                                }`}
                              >
                                I Have My Preferred Song
                              </button>
                            </div>
                            {songMode === "custom" && (
                              <input
                                type="text"
                                value={preferredSong}
                                onChange={(e) => setPreferredSong(e.target.value)}
                                placeholder="Song name or Instagram audio link..."
                                className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                              />
                            )}
                          </div>
                        </div>
                      )}

                      {/* PACKAGE 2: BIRTHDAY, WEDDING & EVENT */}
                      {selectedPkg?.code === "event-shoot" && (
                        <div className="space-y-4">
                          <div>
                            <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1.5">
                              Event Type *
                            </label>
                            <div className="flex flex-wrap gap-2">
                              {[
                                "Birthday Celebration",
                                "Wedding Shoot",
                                "Engagement / Haldi",
                                "Housewarming / Naming",
                                "Other Event",
                              ].map((ev) => (
                                <button
                                  key={ev}
                                  type="button"
                                  onClick={() => setEventType(ev)}
                                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                                    eventType === ev
                                      ? "bg-[#171717] text-white border-[#171717]"
                                      : "bg-[#FAFAF8] text-[#4A4A4A] border-[#EAEAE7] hover:border-[#2C72B2]"
                                  }`}
                                >
                                  {ev}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1.5">
                              Event Venue / Function Hall Address *
                            </label>
                            <textarea
                              rows={2}
                              value={venueAddress}
                              onChange={(e) => setVenueAddress(e.target.value)}
                              placeholder="Enter venue name, landmark, or Google Maps pin details..."
                              className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1.5">
                              Preferred Song / Vibe (Optional)
                            </label>
                            <input
                              type="text"
                              value={preferredSong}
                              onChange={(e) => setPreferredSong(e.target.value)}
                              placeholder="e.g. Emotional family song, energetic birthday beat..."
                              className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                            />
                          </div>
                        </div>
                      )}

                      {/* PACKAGE 3: PERSONAL REELS & COUPLE */}
                      {selectedPkg?.code === "personal-couple" && (
                        <div className="space-y-4">
                          <div>
                            <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1.5">
                              Shoot Type *
                            </label>
                            <div className="flex flex-wrap gap-2">
                              {[
                                "Single-Person / Hype Reel",
                                "Couple Reels & Photos",
                                "Creative Portraits + Reel",
                                "Fashion / Lifestyle Reel",
                              ].map((cat) => (
                                <button
                                  key={cat}
                                  type="button"
                                  onClick={() => setShootCategory(cat)}
                                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                                    shootCategory === cat
                                      ? "bg-[#171717] text-white border-[#171717]"
                                      : "bg-[#FAFAF8] text-[#4A4A4A] border-[#EAEAE7] hover:border-[#2C72B2]"
                                  }`}
                                >
                                  {cat}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-2.5">
                            <label className="block text-xs font-mono uppercase text-[#6F6F6F]">
                              Shooting Spot Preference *
                            </label>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <button
                                type="button"
                                onClick={() => setSpotMode("suggest")}
                                className={`p-3 rounded-xl border text-xs font-bold text-left ${
                                  spotMode === "suggest"
                                    ? "bg-[#EBF3FA] border-[#2C72B2] text-[#2C72B2]"
                                    : "bg-[#FAFAF8] border-[#EAEAE7] text-[#6F6F6F]"
                                }`}
                              >
                                Suggest Scenic Parks &amp; Spots
                              </button>
                              <button
                                type="button"
                                onClick={() => setSpotMode("custom")}
                                className={`p-3 rounded-xl border text-xs font-bold text-left ${
                                  spotMode === "custom"
                                    ? "bg-[#EBF3FA] border-[#2C72B2] text-[#2C72B2]"
                                    : "bg-[#FAFAF8] border-[#EAEAE7] text-[#6F6F6F]"
                                }`}
                              >
                                I Have a Preferred Location
                              </button>
                            </div>
                            {spotMode === "custom" && (
                              <input
                                type="text"
                                value={preferredSpot}
                                onChange={(e) => setPreferredSpot(e.target.value)}
                                placeholder="e.g. Bhavani Island, Prakasam Barrage, Cafe..."
                                className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                              />
                            )}
                          </div>

                          <div>
                            <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1.5">
                              Favourite Song / Reference Vibe (Optional)
                            </label>
                            <input
                              type="text"
                              value={preferredSong}
                              onChange={(e) => setPreferredSong(e.target.value)}
                              placeholder="Song name or reference Instagram link"
                              className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                            />
                          </div>
                        </div>
                      )}

                      {/* PACKAGE 4: PROFESSIONAL REEL EDITING */}
                      {selectedPkg?.code === "reel-editing" && (
                        <div className="space-y-4">
                          <div className="p-3.5 rounded-2xl bg-[#EBF3FA] border border-[#D5E7F7] text-xs text-[#171717] leading-relaxed">
                            <strong>Note:</strong> Please upload all original raw video clips to a
                            Google Drive folder with viewing access enabled before editing begins.
                          </div>

                          <div>
                            <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1.5">
                              1. Google Drive Folder Link (Original Raw Video Clips) *
                            </label>
                            <input
                              type="url"
                              value={driveLink}
                              onChange={(e) => setDriveLink(e.target.value)}
                              placeholder="https://drive.google.com/drive/folders/..."
                              className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1.5">
                              2. 2–3 Reference Reel Links (Editing Style)
                            </label>
                            <textarea
                              rows={2}
                              value={referenceLinks}
                              onChange={(e) => setReferenceLinks(e.target.value)}
                              placeholder="Paste 2–3 Instagram Reel / YouTube Short links..."
                              className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1.5">
                                3. Preferred Song or Audio
                              </label>
                              <input
                                type="text"
                                value={preferredSong}
                                onChange={(e) => setPreferredSong(e.target.value)}
                                placeholder="Song name or audio link"
                                className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1.5">
                                4. Required Video Duration
                              </label>
                              <select
                                value={videoDuration}
                                onChange={(e) => setVideoDuration(e.target.value)}
                                className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                              >
                                <option value="15 – 30 seconds">15 – 30 seconds</option>
                                <option value="30 – 60 seconds">30 – 60 seconds</option>
                                <option value="60 – 90 seconds">60 – 90 seconds</option>
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1.5">
                              5. Text, Captions, Logos or Special Details
                            </label>
                            <textarea
                              rows={2}
                              value={textCaptionsLogos}
                              onChange={(e) => setTextCaptionsLogos(e.target.value)}
                              placeholder="Mention any titles, captions, watermark/logo notes, or color vibe..."
                              className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ================= STEP 4: DATE & TIME ================= */}
                  {step === 4 && (
                    <div className="space-y-5">
                      <div>
                        <span className="text-[11px] font-mono uppercase tracking-wider text-[#2C72B2] font-bold">
                          Step 4 of 5
                        </span>
                        <h3 className="text-xl font-black text-[#171717] mt-0.5">
                          {selectedPkg?.code === "reel-editing"
                            ? "Select Expected Delivery Date & Contact Slot"
                            : "Choose Preferred Shoot Date & Time Slot"}
                        </h3>
                      </div>

                      {/* Strict 2-Day Advance + 1-Day Urgent Notice */}
                      <div className="p-4 rounded-2xl bg-[#FEF6EE] border border-[#F9DBAF] space-y-2">
                        <div className="flex items-start gap-2.5">
                          <Calendar className="w-4 h-4 text-[#C4320A] shrink-0 mt-0.5" />
                          <div className="text-xs text-[#7A2E0E] leading-relaxed">
                            <strong className="font-extrabold">
                              Minimum {settings.minAdvanceDays} Days Advance Booking Rule:
                            </strong>{" "}
                            All online bookings must be scheduled at least{" "}
                            <strong>{settings.minAdvanceDays} days in advance</strong> (earliest
                            available date: <span className="font-mono font-bold">{minDateStr}</span>
                            ).
                            <br />
                            <span className="block mt-1">
                              <strong>Need a shoot 1 day before / tomorrow?</strong> Contact us
                              directly at{" "}
                              <a href={`tel:${tel1}`} className="underline font-bold">
                                {settings.contactPhone1}
                              </a>{" "}
                              or{" "}
                              <a href={`tel:${tel2}`} className="underline font-bold">
                                {settings.contactPhone2}
                              </a>
                              .
                            </span>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1.5">
                          {selectedPkg?.code === "reel-editing"
                            ? "Expected Delivery Date *"
                            : "Preferred Shoot Date *"}
                        </label>
                        <input
                          type="date"
                          min={minDateStr}
                          value={preferredDate}
                          onChange={(e) => setPreferredDate(e.target.value)}
                          className="w-full sm:w-72 px-4 py-2.5 text-sm font-mono rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-2">
                          Preferred Time Slot *
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {(settings.timeSlots || []).map((slot) => {
                            const active = preferredTime === slot;
                            return (
                              <button
                                key={slot}
                                type="button"
                                onClick={() => setPreferredTime(slot)}
                                className={`px-4 py-3 rounded-xl border text-xs font-mono font-bold text-left flex items-center justify-between transition-all ${
                                  active
                                    ? "bg-[#171717] text-white border-[#171717]"
                                    : "bg-[#FAFAF8] text-[#171717] border-[#EAEAE7] hover:border-[#2C72B2]"
                                }`}
                              >
                                <span>{slot}</span>
                                <Clock className="w-3.5 h-3.5 opacity-70" />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ================= STEP 5: REVIEW & PAY 50% ADVANCE ================= */}
                  {step === 5 && (
                    <div className="space-y-6">
                      <div>
                        <span className="text-[11px] font-mono uppercase tracking-wider text-[#027A48] font-bold">
                          Step 5 of 5 · Final Step
                        </span>
                        <h3 className="text-xl font-black text-[#171717] mt-0.5">
                          Review Quotation &amp; Pay {settings.advancePercentage}% Advance
                        </h3>
                      </div>

                      {/* Full Review Summary */}
                      <div className="p-4 sm:p-5 rounded-2xl bg-[#FAFAF8] border border-[#EAEAE7] space-y-3 text-xs sm:text-sm">
                        <div className="flex flex-wrap justify-between gap-2 pb-2.5 border-b border-[#EAEAE7]">
                          <div>
                            <span className="text-[10px] font-mono uppercase text-[#8E8E8E] block">
                              Selected Package
                            </span>
                            <span className="font-extrabold text-[#171717]">
                              {selectedPkg?.title}
                            </span>
                          </div>
                          <div className="sm:text-right">
                            <span className="text-[10px] font-mono uppercase text-[#8E8E8E] block">
                              Date &amp; Time
                            </span>
                            <span className="font-mono font-bold text-[#2C72B2]">
                              {preferredDate} · {preferredTime}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#6F6F6F]">
                          <div>
                            Customer: <strong className="text-[#171717]">{fullName}</strong>
                          </div>
                          <div>
                            Mobile / WA: <strong className="text-[#171717]">{mobile}</strong>
                          </div>
                          <div>
                            Location:{" "}
                            <strong className="text-[#171717]">
                              {selectedPkg?.pricingType === "editing_tiered"
                                ? `Remote (${pricing.tierLabel})`
                                : selectedLocation}
                            </strong>
                          </div>
                          {cameraAddon && selectedPkg?.allowCameraAddon && (
                            <div>
                              Add-on:{" "}
                              <strong className="text-[#027A48]">
                                {settings.cameraAddonName}
                              </strong>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* 50% Advance Payment Panel */}
                      <div className="p-5 sm:p-6 rounded-3xl bg-[#EBF3FA]/50 border border-[#D5E7F7] space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-mono uppercase tracking-wider text-[#2C72B2] font-bold">
                              Mandatory {settings.advancePercentage}% Booking Advance
                            </span>
                            <h4 className="text-lg font-black text-[#171717]">
                              Pay {formatINR(pricing.advanceAmount)} Now to Confirm Slot
                            </h4>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-[#027A48] bg-[#ECFDF3] px-3 py-1 rounded-full border border-[#ABEFC6] self-start">
                            <ShieldCheck className="w-3.5 h-3.5" /> 0% Convenience Fee
                          </span>
                        </div>

                        {settings.upiId ? (
                          <div className="space-y-5">
                            {/* Payment mode switcher */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <button
                                type="button"
                                onClick={() => setPaymentChoice("upi")}
                                className={`p-3 rounded-xl border text-xs font-bold text-left ${
                                  paymentChoice === "upi"
                                    ? "bg-white border-[#2C72B2] text-[#171717] shadow-xs"
                                    : "bg-white/50 border-[#EAEAE7] text-[#6F6F6F]"
                                }`}
                              >
                                Instant UPI QR / GPay / PhonePe (Recommended)
                              </button>
                              <button
                                type="button"
                                onClick={() => setPaymentChoice("whatsapp_assist")}
                                className={`p-3 rounded-xl border text-xs font-bold text-left ${
                                  paymentChoice === "whatsapp_assist"
                                    ? "bg-white border-[#2C72B2] text-[#171717] shadow-xs"
                                    : "bg-white/50 border-[#EAEAE7] text-[#6F6F6F]"
                                }`}
                              >
                                Reserve &amp; Pay Advance on WhatsApp
                              </button>
                            </div>

                            {paymentChoice === "upi" ? (
                              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center bg-white p-5 rounded-2xl border border-[#EAEAE7]">
                                <div className="md:col-span-5 flex justify-center">
                                  <UpiQrCode upiUri={upiUri} size={180} />
                                </div>
                                <div className="md:col-span-7 space-y-3.5">
                                  <div className="space-y-1">
                                    <span className="text-[10px] font-mono uppercase text-[#8E8E8E] block">
                                      Pay Exact 50% Advance To UPI ID
                                    </span>
                                    <div className="flex items-center gap-2">
                                      <code className="px-3 py-1.5 rounded-lg bg-[#FAFAF8] border border-[#EAEAE7] text-xs font-mono font-bold text-[#171717] break-all">
                                        {settings.upiId}
                                      </code>
                                      <button
                                        type="button"
                                        onClick={handleCopyUpi}
                                        className="p-2 rounded-lg bg-[#FAFAF8] border border-[#EAEAE7] hover:border-[#2C72B2] text-[#2C72B2]"
                                        title="Copy UPI ID"
                                      >
                                        {copiedUpi ? (
                                          <Check className="w-3.5 h-3.5 text-[#027A48]" />
                                        ) : (
                                          <Copy className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                    </div>
                                  </div>

                                  <a
                                    href={upiUri}
                                    className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl bg-[#171717] hover:bg-[#2C72B2] text-white text-xs font-bold uppercase tracking-wider transition-colors"
                                  >
                                    <span>
                                      Open UPI App · Pay {formatINR(pricing.advanceAmount)}
                                    </span>
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </a>

                                  <div>
                                    <label className="block text-[11px] font-mono uppercase text-[#6F6F6F] font-bold mb-1">
                                      Enter UPI Transaction ID / UTR Number *
                                    </label>
                                    <input
                                      type="text"
                                      value={upiTransactionId}
                                      onChange={(e) => setUpiTransactionId(e.target.value)}
                                      placeholder="e.g. 429182736455"
                                      className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                                    />
                                    <span className="text-[10px] text-[#8E8E8E] mt-1 block">
                                      After paying {formatINR(pricing.advanceAmount)}, paste the
                                      12-digit UTR/Reference ID here to confirm.
                                    </span>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="p-4 rounded-2xl bg-white border border-[#EAEAE7] text-xs text-[#4A4A4A] leading-relaxed">
                                Click <strong>Confirm Booking</strong> below to lock your booking
                                reference. We&apos;ll immediately open WhatsApp with your quotation
                                so you can send the <strong>{formatINR(pricing.advanceAmount)}</strong>{" "}
                                50% advance directly to our coordinator ({settings.contactPhone1}).
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="p-4 rounded-2xl bg-white border border-[#EAEAE7] space-y-2 text-xs text-[#4A4A4A] leading-relaxed">
                            <p className="font-bold text-[#171717]">
                              Complete 50% Advance ({formatINR(pricing.advanceAmount)}) via
                              WhatsApp / UPI Assist
                            </p>
                            <p>
                              Submit your booking below to generate your official{" "}
                              <strong>UXI Booking Reference ID</strong>. You can immediately send
                              the 50% advance via PhonePe / GPay to our coordinator at{" "}
                              <strong>{settings.contactPhone1}</strong> or{" "}
                              <strong>{settings.contactPhone2}</strong> to lock the slot.
                            </p>
                            <div className="pt-1">
                              <label className="block text-[11px] font-mono uppercase text-[#6F6F6F] mb-1">
                                Already Paid? Enter UTR / Transaction Ref (Optional)
                              </label>
                              <input
                                type="text"
                                value={upiTransactionId}
                                onChange={(e) => setUpiTransactionId(e.target.value)}
                                placeholder="Optional UTR number if already transferred"
                                className="w-full px-3.5 py-2 text-xs font-mono rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Wizard Navigation Footer */}
                  <div className="mt-8 pt-6 border-t border-[#EAEAE7] flex items-center justify-between gap-3">
                    {step > 1 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setStepError("");
                          setStep((s) => s - 1);
                        }}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#FAFAF8] hover:bg-[#F5F5F3] border border-[#EAEAE7] text-xs font-bold uppercase tracking-wider text-[#171717] transition-colors"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back</span>
                      </button>
                    ) : (
                      <div />
                    )}

                    {step < 5 ? (
                      <Button
                        type="button"
                        size="md"
                        variant="primary"
                        onClick={handleNextStep}
                      >
                        CONTINUE
                      </Button>
                    ) : (
                      <Button
                        type="submit"
                        size="md"
                        variant="primary"
                        disabled={submitting}
                      >
                        {submitting
                          ? "CONFIRMING BOOKING..."
                          : `CONFIRM BOOKING (${formatINR(pricing.advanceAmount)} ADV)`}
                      </Button>
                    )}
                  </div>
                </form>
              </div>

              {/* Sticky Live Quotation Sidebar (Always Visible!) */}
              <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
                <div className="p-6 rounded-3xl bg-white border border-[#EAEAE7] shadow-uxi-sm space-y-5">
                  <div className="flex items-center justify-between border-b border-[#EAEAE7] pb-3.5">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#8E8E8E] block">
                        Live Quotation
                      </span>
                      <h3 className="text-base font-black text-[#171717]">
                        {selectedPkg?.title}
                      </h3>
                    </div>
                    <Badge variant="blue">{selectedPkg?.numberLabel}</Badge>
                  </div>

                  <div className="space-y-2.5 text-sm">
                    <div className="flex items-center justify-between text-[#4A4A4A]">
                      <span>
                        Base Package
                        <span className="block text-[11px] text-[#8E8E8E]">
                          {selectedPkg?.pricingType === "editing_tiered"
                            ? pricing.tierLabel
                            : selectedLocation}
                        </span>
                      </span>
                      <span className="font-mono font-bold text-[#171717]">
                        {formatINR(pricing.basePrice)}
                      </span>
                    </div>

                    {selectedPkg && selectedPkg.extraHourRate > 0 && extraHours > 0 && (
                      <div className="flex items-center justify-between text-[#4A4A4A]">
                        <span>
                          Additional {extraHours} {extraHours === 1 ? "hour" : "hours"}
                          <span className="block text-[11px] text-[#8E8E8E]">
                            {formatINR(selectedPkg.extraHourRate)}/hr
                          </span>
                        </span>
                        <span className="font-mono font-bold text-[#171717]">
                          +{formatINR(pricing.extraHoursCost)}
                        </span>
                      </div>
                    )}

                    {cameraAddon && selectedPkg?.allowCameraAddon && (
                      <div className="flex items-center justify-between text-[#4A4A4A]">
                        <span>Nikon Z6 Pro Camera</span>
                        <span className="font-mono font-bold text-[#171717]">
                          +{formatINR(pricing.cameraAddonCost)}
                        </span>
                      </div>
                    )}

                    <div className="pt-3 mt-3 border-t border-[#EAEAE7] flex items-center justify-between">
                      <span className="font-extrabold text-[#171717]">
                        Total Booking Amount
                      </span>
                      <span className="text-xl font-mono font-black text-[#171717]">
                        {formatINR(pricing.totalAmount)}
                      </span>
                    </div>
                  </div>

                  {/* Highlighted 50% Advance Pill */}
                  <div className="p-4 rounded-2xl bg-[#ECFDF3] border border-[#ABEFC6] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[#027A48]">
                        {settings.advancePercentage}% Advance Payment
                      </span>
                      <span className="text-xl font-mono font-black text-[#027A48]">
                        {formatINR(pricing.advanceAmount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#05603A]">
                      <span>Remaining Balance</span>
                      <span className="font-mono font-bold">
                        {formatINR(pricing.balanceAmount)}
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] text-[#6F6F6F] leading-relaxed space-y-1">
                    <p className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-[#2C72B2]" />
                      50% advance locks your shoot date &amp; crew.
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-[#2C72B2]" />
                      Minimum {settings.minAdvanceDays} days advance booking online.
                    </p>
                  </div>
                </div>

                {/* Help Box */}
                <div className="p-5 rounded-2xl bg-white border border-[#EAEAE7] space-y-2.5 text-xs">
                  <p className="font-extrabold text-[#171717]">
                    Other Events, Custom Requirements or 1-Day Urgent Shoot?
                  </p>
                  <p className="text-[#6F6F6F]">
                    Call or WhatsApp our team directly for quick custom quotations:
                  </p>
                  <div className="flex flex-col gap-1.5 font-mono font-bold text-[#2C72B2]">
                    <a href={`tel:${tel1}`} className="hover:underline flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5" /> {settings.contactPhone1}
                    </a>
                    <a href={`tel:${tel2}`} className="hover:underline flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5" /> {settings.contactPhone2}
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ================================================================ */}
      {/* 7. FAQS & CANCELLATION POLICY                                    */}
      {/* ================================================================ */}
      <section className="py-16 sm:py-24 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center space-y-2 mb-10">
          <Badge variant="neutral">05 — Policies &amp; Answers</Badge>
          <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-[#171717]">
            FAQs &amp; Cancellation Policy
          </h2>
        </div>

        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="rounded-2xl bg-white border border-[#EAEAE7] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#FAFAF8] transition-colors"
                >
                  <span className="text-sm font-bold text-[#171717]">{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#6F6F6F] shrink-0 transition-transform ${
                      isOpen ? "rotate-180 text-[#2C72B2]" : ""
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="px-5 pb-4 pt-1 text-xs sm:text-sm text-[#6F6F6F] leading-relaxed border-t border-[#EAEAE7]/60">
                        {item.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        {/* Bottom Direct Contact Strip */}
        <div className="mt-14 p-6 sm:p-10 rounded-3xl bg-[#EBF3FA] border border-[#D5E7F7] text-center space-y-4">
          <Badge variant="blue">Custom Shoots &amp; Urgent Slots</Badge>
          <h3 className="text-2xl sm:text-3xl font-black text-[#171717]">
            Planning a Custom Event or Need a Shoot Tomorrow?
          </h3>
          <p className="text-sm text-[#555555] max-w-xl mx-auto">
            For 1-day-before urgent bookings, full-day weddings, commercial shoots, or custom
            requirements, reach out directly to our photography team.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <a
              href={`tel:${tel1}`}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#171717] hover:bg-[#2C72B2] text-white text-xs font-mono font-bold transition-colors"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call {settings.contactPhone1}</span>
            </a>
            <a
              href={`tel:${tel2}`}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white hover:bg-[#FAFAF8] border border-[#D5E7F7] text-[#171717] text-xs font-mono font-bold transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-[#2C72B2]" />
              <span>Call {settings.contactPhone2}</span>
            </a>
            <a
              href={`https://wa.me/${(settings.whatsappNumber || "919391781748").replace(/[^\d]/g, "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-mono font-bold transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp Team</span>
            </a>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* VIEW DETAILS MODAL                                               */}
      {/* ================================================================ */}
      {detailPkg && (
        <div
          data-lenis-prevent="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDetailPkg(null)}
        >
          <div
            data-lenis-prevent="true"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl border border-[#EAEAE7] shadow-2xl max-w-xl w-full max-h-[88vh] flex flex-col overflow-hidden"
          >
            <div className="p-6 border-b border-[#EAEAE7] flex items-center justify-between shrink-0">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#2C72B2] font-bold">
                  Package {detailPkg.numberLabel} · {detailPkg.badge}
                </span>
                <h3 className="text-xl font-black text-[#171717] mt-0.5">
                  {detailPkg.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailPkg(null)}
                className="p-2 rounded-xl text-[#8E8E8E] hover:text-[#171717] hover:bg-[#FAFAF8]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              data-lenis-prevent="true"
              className="flex-1 min-h-0 overflow-y-auto admin-scroll p-6 space-y-5 text-sm"
            >
              <p className="text-xs font-mono uppercase tracking-wider text-[#2C72B2] font-bold">
                {detailPkg.subtitle}
              </p>

              <div className="space-y-2">
                <h4 className="text-xs font-mono uppercase text-[#8E8E8E] font-bold">
                  What&apos;s Included
                </h4>
                <ul className="space-y-2">
                  {detailPkg.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-[#171717]">
                      <CheckCircle2 className="w-4 h-4 text-[#2C72B2] shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {detailPkg.code === "reel-editing" && (
                <div className="p-4 rounded-2xl bg-[#FAFAF8] border border-[#EAEAE7] space-y-2">
                  <h4 className="text-xs font-mono uppercase text-[#171717] font-bold">
                    Client Requirements for Editing
                  </h4>
                  <ol className="list-decimal list-inside space-y-1 text-xs text-[#4A4A4A]">
                    <li>Upload all original video clips to a Google Drive folder.</li>
                    <li>Share 2–3 reference reel links to explain preferred editing style.</li>
                    <li>Share the preferred song or audio.</li>
                    <li>Mention the required video duration.</li>
                    <li>Provide text, captions, logos or other details to be included.</li>
                    <li>Mention the expected delivery date.</li>
                  </ol>
                </div>
              )}

              {detailPkg.additionalNotes?.length > 0 && (
                <div className="p-4 rounded-2xl bg-[#EBF3FA]/50 border border-[#D5E7F7] space-y-1.5">
                  <h4 className="text-xs font-mono uppercase text-[#2C72B2] font-bold">
                    Important Notes &amp; Conditions
                  </h4>
                  {detailPkg.additionalNotes.map((n) => (
                    <p key={n} className="text-xs text-[#4A4A4A]">
                      • {n}
                    </p>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 sm:p-5 border-t border-[#EAEAE7] bg-[#FAFAF8] flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setDetailPkg(null)}
                className="px-4 py-2 rounded-full bg-white border border-[#EAEAE7] text-xs font-mono text-[#6F6F6F]"
              >
                Close
              </button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  const code = detailPkg.code;
                  setDetailPkg(null);
                  handleSelectPackage(code, true);
                }}
              >
                BOOK THIS PACKAGE
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
