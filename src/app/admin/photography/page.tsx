"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import DeleteConfirmModal from "@/components/admin/DeleteConfirmModal";
import {
  Camera,
  Calendar,
  Search,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  Clock,
  IndianRupee,
  Phone,
  MessageCircle,
  Edit2,
  Trash2,
  X,
  Save,
  Sliders,
  Settings as SettingsIcon,
  Eye,
  Plus,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";

interface BookingItem {
  _id: string;
  bookingCode: string;
  packageCode: string;
  packageTitle: string;
  fullName: string;
  mobile: string;
  whatsapp: string;
  email?: string;
  location: string;
  additionalMessage?: string;
  preferredDate: string;
  preferredTime: string;
  requirements: Record<string, any>;
  basePrice: number;
  extraHours: number;
  extraHourRate: number;
  extraHoursCost: number;
  cameraAddonSelected: boolean;
  cameraAddonCost: number;
  totalAmount: number;
  advancePercentage: number;
  advanceAmount: number;
  balanceAmount: number;
  paymentMethod: string;
  upiTransactionId?: string;
  paymentStatus:
    | "pending_payment"
    | "pending_verification"
    | "advance_paid"
    | "fully_paid"
    | "refunded";
  bookingStatus:
    | "pending"
    | "confirmed"
    | "in_progress"
    | "completed"
    | "cancelled";
  adminNotes?: string;
  createdAt: string;
}

interface BookingStats {
  total: number;
  pending: number;
  confirmed: number;
  completed: number;
  pendingPayments: number;
  totalValue: number;
  collectedRevenue: number;
}

interface PackageItem {
  _id: string;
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
  locationPrices: { location: string; price: number }[];
  editingTiers: { id: string; label: string; description: string; price: number }[];
  extraHourRate: number;
  allowCameraAddon: boolean;
  active: boolean;
  order: number;
}

interface SettingsData {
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

const BOOKING_STATUS_STYLES: Record<string, string> = {
  pending: "bg-[#FEF6EE] text-[#C4320A] border-[#F9DBAF]",
  confirmed: "bg-[#EBF3FA] text-[#2C72B2] border-[#D5E7F7]",
  in_progress: "bg-[#F4EBFF] text-[#7B39ED] border-[#E9D7FE]",
  completed: "bg-[#ECFDF3] text-[#027A48] border-[#ABEFC6]",
  cancelled: "bg-[#FEE4E2] text-[#B42318] border-[#FECDCA]",
};

const PAYMENT_STATUS_STYLES: Record<string, string> = {
  pending_payment: "bg-[#FAFAF8] text-[#6F6F6F] border-[#EAEAE7]",
  pending_verification: "bg-[#FEF6EE] text-[#C4320A] border-[#F9DBAF]",
  advance_paid: "bg-[#EBF3FA] text-[#2C72B2] border-[#D5E7F7]",
  fully_paid: "bg-[#ECFDF3] text-[#027A48] border-[#ABEFC6]",
  refunded: "bg-[#FEE4E2] text-[#B42318] border-[#FECDCA]",
};

function formatINR(val: number) {
  return `₹${Number(val || 0).toLocaleString("en-IN")}`;
}

export default function AdminPhotographyPage() {
  const [activeTab, setActiveTab] = useState<"bookings" | "packages" | "settings">(
    "bookings"
  );

  // Bookings state
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [stats, setStats] = useState<BookingStats>({
    total: 0,
    pending: 0,
    confirmed: 0,
    completed: 0,
    pendingPayments: 0,
    totalValue: 0,
    collectedRevenue: 0,
  });
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedBooking, setSelectedBooking] = useState<BookingItem | null>(null);
  const [detailNotes, setDetailNotes] = useState("");
  const [savingBooking, setSavingBooking] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BookingItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Packages state
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [loadingPackages, setLoadingPackages] = useState(false);
  const [editingPkg, setEditingPkg] = useState<PackageItem | null>(null);
  const [pkgFeaturesText, setPkgFeaturesText] = useState("");
  const [pkgNotesText, setPkgNotesText] = useState("");
  const [savingPkg, setSavingPkg] = useState(false);

  // Settings state
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [timeSlotsText, setTimeSlotsText] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchBookings = useCallback(async () => {
    setLoadingBookings(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== "all") qs.set("status", statusFilter);
      if (paymentFilter !== "all") qs.set("paymentStatus", paymentFilter);
      if (search.trim()) qs.set("search", search.trim());

      const res = await fetch(`/api/admin/photography/bookings?${qs.toString()}`);
      const data = await res.json();
      if (data.success) {
        setBookings(data.data || []);
        if (data.stats) setStats(data.stats);
      }
    } catch (err) {
      console.error("Failed to fetch photography bookings:", err);
    } finally {
      setLoadingBookings(false);
    }
  }, [statusFilter, paymentFilter, search]);

  const fetchPackages = useCallback(async () => {
    setLoadingPackages(true);
    try {
      const res = await fetch("/api/admin/photography/packages");
      const data = await res.json();
      if (data.success) {
        setPackages(data.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch packages:", err);
    } finally {
      setLoadingPackages(false);
    }
  }, []);

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/photography/settings");
      const data = await res.json();
      if (data.success && data.data) {
        setSettings(data.data);
        setTimeSlotsText((data.data.timeSlots || []).join("\n"));
      }
    } catch (err) {
      console.error("Failed to fetch photography settings:", err);
    }
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  useEffect(() => {
    fetchPackages();
    fetchSettings();
  }, [fetchPackages, fetchSettings]);

  const handleUpdateBooking = async (
    id: string,
    patch: Partial<{
      bookingStatus: BookingItem["bookingStatus"];
      paymentStatus: BookingItem["paymentStatus"];
      adminNotes: string;
    }>
  ) => {
    setSavingBooking(true);
    try {
      const res = await fetch("/api/admin/photography/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...patch }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Update failed");
      }
      if (selectedBooking && selectedBooking._id === id) {
        setSelectedBooking(data.data);
      }
      showToast("success", "Booking updated successfully.");
      fetchBookings();
    } catch (err: any) {
      showToast("error", err.message || "Failed to update booking");
    } finally {
      setSavingBooking(false);
    }
  };

  const handleDeleteBooking = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await fetch(
        `/api/admin/photography/bookings?id=${deleteTarget._id}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (data.success) {
        setDeleteTarget(null);
        if (selectedBooking?._id === deleteTarget._id) setSelectedBooking(null);
        showToast("success", "Booking deleted.");
        fetchBookings();
      }
    } catch (err) {
      showToast("error", "Failed to delete booking.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleOpenEditPackage = (pkg: PackageItem) => {
    setEditingPkg(JSON.parse(JSON.stringify(pkg)));
    setPkgFeaturesText((pkg.features || []).join("\n"));
    setPkgNotesText((pkg.additionalNotes || []).join("\n"));
  };

  const handleSavePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPkg) return;
    setSavingPkg(true);
    try {
      const res = await fetch("/api/admin/photography/packages", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...editingPkg,
          features: pkgFeaturesText,
          additionalNotes: pkgNotesText,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to save package");
      }
      setEditingPkg(null);
      showToast("success", "Package pricing & details updated live!");
      fetchPackages();
    } catch (err: any) {
      showToast("error", err.message || "Failed to save package");
    } finally {
      setSavingPkg(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin/photography/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settings,
          timeSlots: timeSlotsText,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to save settings");
      }
      setSettings(data.data);
      showToast("success", "Photography payment & booking settings saved!");
    } catch (err: any) {
      showToast("error", err.message || "Failed to save settings");
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl border shadow-lg text-xs font-mono font-bold flex items-center gap-2 ${
            toast.type === "success"
              ? "bg-[#ECFDF3] border-[#ABEFC6] text-[#027A48]"
              : "bg-[#FEE4E2] border-[#FECDCA] text-[#B42318]"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="w-4 h-4" />
          ) : (
            <AlertCircle className="w-4 h-4" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#EAEAE7]">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <Badge variant="blue">PHOTOGRAPHY &amp; REELS</Badge>
            <span className="text-xs font-mono text-[#8E8E8E]">
              Bookings, Pricing &amp; 50% Advance
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#171717] tracking-tight">
            Photography Dashboard
          </h1>
          <p className="text-xs text-[#6F6F6F] mt-1">
            Manage shoot reservations, verify 50% UPI advances, and edit live package prices.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/photography-booking"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#EAEAE7] hover:border-[#2C72B2] text-xs font-mono font-bold text-[#171717] transition-colors shadow-xs"
          >
            <span>Public Booking Page</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#2C72B2]" />
          </Link>

          <button
            onClick={() => {
              fetchBookings();
              fetchPackages();
              fetchSettings();
            }}
            className="p-2.5 rounded-xl bg-white border border-[#EAEAE7] text-[#171717] hover:bg-[#FAFAF8] transition-colors shadow-xs"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loadingBookings ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* UPI Not Configured Warning Banner */}
      {settings && !settings.upiId && (
        <div className="p-4 rounded-2xl bg-[#FEF6EE] border border-[#F9DBAF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#C4320A] shrink-0 mt-0.5" />
            <div className="text-xs text-[#7A2E0E]">
              <strong>Set Your Personal UPI ID to Enable Live QR Checkout:</strong> Customers
              can already book via WhatsApp Assist, or add your UPI ID (e.g.{" "}
              <code className="font-mono font-bold">9391781748@ybl</code>) in Payment Settings to
              auto-generate exact 50% advance QR codes.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("settings")}
            className="px-3.5 py-2 rounded-xl bg-[#171717] text-white text-xs font-mono font-bold shrink-0 hover:bg-[#2C72B2] transition-colors"
          >
            Add UPI ID →
          </button>
        </div>
      )}

      {/* Top 4 Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-[#EAEAE7] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase text-[#6F6F6F]">
              Total Bookings
            </span>
            <Camera className="w-4 h-4 text-[#2C72B2]" />
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-black text-[#171717]">{stats.total}</span>
            <span className="text-[11px] font-mono text-[#6F6F6F]">
              {formatINR(stats.totalValue)} value
            </span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#EAEAE7] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase text-[#6F6F6F]">
              Pending Requests
            </span>
            <Clock className="w-4 h-4 text-[#C4320A]" />
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-black text-[#171717]">{stats.pending}</span>
            <span className="text-[11px] font-mono text-[#C4320A]">Needs review</span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#EAEAE7] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase text-[#6F6F6F]">
              Confirmed Shoots
            </span>
            <CheckCircle2 className="w-4 h-4 text-[#027A48]" />
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-black text-[#171717]">{stats.confirmed}</span>
            <span className="text-[11px] font-mono text-[#027A48]">
              {stats.completed} Completed
            </span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#EAEAE7] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase text-[#6F6F6F]">
              Pending Payments
            </span>
            <IndianRupee className="w-4 h-4 text-[#2C72B2]" />
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-black text-[#171717]">
              {stats.pendingPayments}
            </span>
            <span className="text-[11px] font-mono text-[#027A48]">
              {formatINR(stats.collectedRevenue)} paid
            </span>
          </div>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#EAEAE7] pb-3">
        {[
          { id: "bookings", label: "Booking Management", icon: Calendar },
          { id: "packages", label: "Packages & Pricing", icon: Sliders },
          { id: "settings", label: "UPI & Shoot Settings", icon: SettingsIcon },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all ${
                active
                  ? "bg-[#171717] text-white shadow-xs"
                  : "bg-white border border-[#EAEAE7] text-[#6F6F6F] hover:text-[#171717]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ================================================================ */}
      {/* TAB 1: BOOKING MANAGEMENT                                        */}
      {/* ================================================================ */}
      {activeTab === "bookings" && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white border border-[#EAEAE7] text-xs font-mono text-[#171717] focus:outline-none focus:border-[#2C72B2]"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>

              <select
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white border border-[#EAEAE7] text-xs font-mono text-[#171717] focus:outline-none focus:border-[#2C72B2]"
              >
                <option value="all">All Payments</option>
                <option value="pending_verification">Verify 50% UTR</option>
                <option value="pending_payment">Pending Payment</option>
                <option value="advance_paid">50% Advance Paid</option>
                <option value="fully_paid">Fully Paid</option>
              </select>
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-[#8E8E8E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, customer, mobile, UTR..."
                className="w-full pl-9 pr-4 py-2 text-xs rounded-xl bg-white border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
              />
            </div>
          </div>

          {loadingBookings ? (
            <div className="p-12 text-center text-xs font-mono text-[#8E8E8E] bg-white rounded-2xl border border-[#EAEAE7]">
              Loading photography bookings...
            </div>
          ) : bookings.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-[#EAEAE7] space-y-2">
              <Camera className="w-8 h-8 text-[#8E8E8E] mx-auto opacity-50" />
              <p className="text-sm font-bold text-[#171717]">No photography bookings yet</p>
              <p className="text-xs text-[#6F6F6F]">
                Share{" "}
                <Link href="/photography-booking" target="_blank" className="text-[#2C72B2] underline">
                  /photography-booking
                </Link>{" "}
                with clients to start receiving bookings here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {bookings.map((b) => (
                <div
                  key={b._id}
                  className="p-5 rounded-2xl bg-white border border-[#EAEAE7] hover:border-[#2C72B2]/40 transition-all shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#171717] text-white text-[11px] font-mono font-bold">
                        {b.bookingCode}
                      </span>
                      <span className="text-sm font-extrabold text-[#171717]">
                        {b.fullName}
                      </span>
                      <span className="text-xs font-mono text-[#2C72B2] bg-[#EBF3FA] px-2 py-0.5 rounded-md border border-[#D5E7F7] font-semibold">
                        {b.packageTitle}
                      </span>
                      {b.cameraAddonSelected && (
                        <span className="text-[10px] font-mono text-[#027A48] bg-[#ECFDF3] px-2 py-0.5 rounded-md border border-[#ABEFC6] font-bold">
                          + Nikon Z6
                        </span>
                      )}
                      {b.extraHours > 0 && (
                        <span className="text-[10px] font-mono text-[#6F6F6F] bg-[#FAFAF8] px-2 py-0.5 rounded-md border border-[#EAEAE7]">
                          +{b.extraHours}h extra
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#6F6F6F]">
                      <span className="font-mono font-bold text-[#171717]">
                        📅 {b.preferredDate} · {b.preferredTime}
                      </span>
                      <span>📍 {b.location}</span>
                      <a href={`tel:${b.mobile}`} className="hover:text-[#2C72B2] flex items-center gap-1">
                        <Phone className="w-3 h-3" /> {b.mobile}
                      </a>
                      {b.upiTransactionId && (
                        <span className="font-mono text-[11px] text-[#2C72B2] font-bold">
                          UTR: {b.upiTransactionId}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs font-mono">
                      <span className="font-bold text-[#171717]">
                        Total: {formatINR(b.totalAmount)}
                      </span>
                      <span className="text-[#8E8E8E]">·</span>
                      <span className="font-bold text-[#027A48]">
                        50% Adv: {formatINR(b.advanceAmount)}
                      </span>
                      <span className="text-[#8E8E8E]">·</span>
                      <span className="text-[#6F6F6F]">
                        Bal: {formatINR(b.balanceAmount)}
                      </span>
                    </div>
                  </div>

                  {/* Right Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span
                      className={`px-2.5 py-1 rounded-xl border text-[10px] font-mono font-bold uppercase ${
                        PAYMENT_STATUS_STYLES[b.paymentStatus] || ""
                      }`}
                    >
                      {b.paymentStatus.replace(/_/g, " ")}
                    </span>

                    <span
                      className={`px-2.5 py-1 rounded-xl border text-[10px] font-mono font-bold uppercase ${
                        BOOKING_STATUS_STYLES[b.bookingStatus] || ""
                      }`}
                    >
                      {b.bookingStatus.replace(/_/g, " ")}
                    </span>

                    {(b.paymentStatus === "pending_verification" ||
                      b.paymentStatus === "pending_payment") && (
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateBooking(b._id, {
                            paymentStatus: "advance_paid",
                            bookingStatus: "confirmed",
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-[#ECFDF3] hover:bg-[#D1FADF] border border-[#ABEFC6] text-[#027A48] text-xs font-mono font-bold flex items-center gap-1 transition-colors"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Verify 50%</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBooking(b);
                        setDetailNotes(b.adminNotes || "");
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#FAFAF8] hover:bg-white border border-[#EAEAE7] hover:border-[#2C72B2] text-xs font-mono text-[#171717] flex items-center gap-1 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#2C72B2]" />
                      <span>Details</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(b)}
                      className="p-2 rounded-xl text-[#8E8E8E] hover:text-[#D92D20] hover:bg-[#FEE4E2]/40 transition-colors"
                      title="Delete Booking"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 2: PACKAGES & PRICING EDITOR (DB-DRIVEN)                     */}
      {/* ================================================================ */}
      {activeTab === "packages" && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#EBF3FA]/50 border border-[#D5E7F7] text-xs text-[#171717]">
            <strong>Dynamic Database Pricing:</strong> Any price or feature change you save
            here updates{" "}
            <Link href="/photography-booking" target="_blank" className="text-[#2C72B2] font-bold underline">
              /photography-booking
            </Link>{" "}
            and the live 50% advance calculator immediately.
          </div>

          {loadingPackages ? (
            <div className="p-10 text-center text-xs font-mono text-[#8E8E8E] bg-white rounded-2xl border border-[#EAEAE7]">
              Loading packages...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {packages.map((pkg) => (
                <div
                  key={pkg._id}
                  className="p-5 rounded-2xl bg-white border border-[#EAEAE7] shadow-xs flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono uppercase text-[#2C72B2] font-bold">
                          Package {pkg.numberLabel} · {pkg.badge}
                        </span>
                        <h3 className="text-base font-black text-[#171717] mt-0.5">
                          {pkg.title}
                        </h3>
                        <p className="text-xs text-[#6F6F6F]">{pkg.subtitle}</p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                          pkg.active
                            ? "bg-[#ECFDF3] text-[#027A48] border border-[#ABEFC6]"
                            : "bg-[#FAFAF8] text-[#8E8E8E] border border-[#EAEAE7]"
                        }`}
                      >
                        {pkg.active ? "Active" : "Hidden"}
                      </span>
                    </div>

                    <div className="rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] p-3 space-y-1.5 text-xs">
                      {pkg.pricingType === "editing_tiered"
                        ? pkg.editingTiers.map((t) => (
                            <div key={t.id} className="flex justify-between">
                              <span className="text-[#4A4A4A]">{t.label}</span>
                              <span className="font-mono font-bold text-[#171717]">
                                {formatINR(t.price)}
                              </span>
                            </div>
                          ))
                        : pkg.locationPrices.map((lp) => (
                            <div key={lp.location} className="flex justify-between">
                              <span className="text-[#4A4A4A]">{lp.location}</span>
                              <span className="font-mono font-bold text-[#171717]">
                                {formatINR(lp.price)}
                              </span>
                            </div>
                          ))}
                      {pkg.extraHourRate > 0 && (
                        <div className="flex justify-between pt-1.5 border-t border-[#EAEAE7] text-[#2C72B2]">
                          <span>Extra Hour Rate</span>
                          <span className="font-mono font-bold">
                            +{formatINR(pkg.extraHourRate)}/hr
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenEditPackage(pkg)}
                    className="w-full py-2.5 rounded-xl bg-[#FAFAF8] hover:bg-[#EBF3FA] border border-[#EAEAE7] hover:border-[#2C72B2] text-xs font-mono font-bold text-[#171717] flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-[#2C72B2]" />
                    <span>Edit Pricing &amp; Details</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 3: UPI PAYMENT & SHOOT SETTINGS                              */}
      {/* ================================================================ */}
      {activeTab === "settings" && settings && (
        <form
          onSubmit={handleSaveSettings}
          className="p-6 rounded-3xl bg-white border border-[#EAEAE7] shadow-xs space-y-6 max-w-3xl"
        >
          {/* Personal UPI Payment Setup */}
          <div className="space-y-4 pb-6 border-b border-[#EAEAE7]">
            <div>
              <Badge variant="blue">50% Advance Payment (Personal UPI · 0% Fee)</Badge>
              <h3 className="text-lg font-black text-[#171717] mt-2">
                UPI QR &amp; App Payment Configuration
              </h3>
              <p className="text-xs text-[#6F6F6F] mt-0.5">
                Works with any personal PhonePe, GPay, or Paytm UPI ID — no GST or business
                registration required. The checkout page automatically generates an exact 50%
                advance QR code locked to this UPI ID.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">
                  Your UPI ID (VPA)
                </label>
                <input
                  type="text"
                  value={settings.upiId}
                  onChange={(e) => setSettings({ ...settings, upiId: e.target.value })}
                  placeholder="e.g. 9391781748@ybl or name@okaxis"
                  className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">
                  Payee Display Name
                </label>
                <input
                  type="text"
                  value={settings.upiPayeeName}
                  onChange={(e) =>
                    setSettings({ ...settings, upiPayeeName: e.target.value })
                  }
                  placeholder="UXI TECH Photography"
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717] focus:outline-none focus:border-[#2C72B2]"
                />
              </div>
            </div>
          </div>

          {/* Nikon Z6 Add-on & Rules */}
          <div className="space-y-4 pb-6 border-b border-[#EAEAE7]">
            <h3 className="text-base font-black text-[#171717]">
              Nikon Z6 Camera Add-on &amp; Booking Rules
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">
                  Camera Add-on Name
                </label>
                <input
                  type="text"
                  value={settings.cameraAddonName}
                  onChange={(e) =>
                    setSettings({ ...settings, cameraAddonName: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717]"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">
                  Camera Add-on Price (₹)
                </label>
                <input
                  type="number"
                  value={settings.cameraAddonPrice}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      cameraAddonPrice: Number(e.target.value),
                    })
                  }
                  className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717]"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">
                  Advance Payment Percentage (%)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={settings.advancePercentage}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      advancePercentage: Number(e.target.value),
                    })
                  }
                  className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717]"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">
                  Minimum Advance Days Required
                </label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={settings.minAdvanceDays}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      minAdvanceDays: Number(e.target.value),
                    })
                  }
                  className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717]"
                />
              </div>
            </div>
          </div>

          {/* Contact Numbers & Slots */}
          <div className="space-y-4">
            <h3 className="text-base font-black text-[#171717]">
              Coordinator Contacts &amp; Available Time Slots
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">
                  Contact Phone 1
                </label>
                <input
                  type="text"
                  value={settings.contactPhone1}
                  onChange={(e) =>
                    setSettings({ ...settings, contactPhone1: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717]"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">
                  Contact Phone 2
                </label>
                <input
                  type="text"
                  value={settings.contactPhone2}
                  onChange={(e) =>
                    setSettings({ ...settings, contactPhone2: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717]"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">
                  WhatsApp Number (91...)
                </label>
                <input
                  type="text"
                  value={settings.whatsappNumber}
                  onChange={(e) =>
                    setSettings({ ...settings, whatsappNumber: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">
                Available Time Slots (One per line)
              </label>
              <textarea
                rows={4}
                value={timeSlotsText}
                onChange={(e) => setTimeSlotsText(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl bg-[#FAFAF8] border border-[#EAEAE7] text-[#171717]"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <Button type="submit" disabled={savingSettings} size="sm">
              {savingSettings ? "SAVING..." : "SAVE PHOTOGRAPHY SETTINGS"}
            </Button>
          </div>
        </form>
      )}

      {/* ================================================================ */}
      {/* BOOKING DETAIL MODAL                                             */}
      {/* ================================================================ */}
      {selectedBooking && (
        <div
          data-lenis-prevent="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setSelectedBooking(null)}
        >
          <div
            data-lenis-prevent="true"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl border border-[#EAEAE7] shadow-2xl max-w-2xl w-full h-[88vh] max-h-[820px] flex flex-col overflow-hidden"
          >
            <div className="p-5 sm:p-6 border-b border-[#EAEAE7] flex items-center justify-between shrink-0">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#2C72B2] font-bold">
                  Booking {selectedBooking.bookingCode} ·{" "}
                  {new Date(selectedBooking.createdAt).toLocaleString()}
                </span>
                <h2 className="text-xl font-black text-[#171717] mt-0.5">
                  {selectedBooking.fullName} — {selectedBooking.packageTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="p-2 rounded-xl text-[#8E8E8E] hover:text-[#171717] hover:bg-[#FAFAF8]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              data-lenis-prevent="true"
              className="flex-1 min-h-0 overflow-y-auto admin-scroll p-5 sm:p-6 space-y-5 text-xs sm:text-sm"
            >
              {/* Client Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-[#FAFAF8] border border-[#EAEAE7]">
                <div>
                  <span className="text-[10px] font-mono uppercase text-[#8E8E8E] block">
                    Mobile
                  </span>
                  <a
                    href={`tel:${selectedBooking.mobile}`}
                    className="font-mono font-bold text-[#2C72B2] hover:underline"
                  >
                    {selectedBooking.mobile}
                  </a>
                </div>
                <div>
                  <span className="text-[10px] font-mono uppercase text-[#8E8E8E] block">
                    WhatsApp
                  </span>
                  <a
                    href={`https://wa.me/${selectedBooking.whatsapp.replace(/[^\d]/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono font-bold text-[#027A48] hover:underline inline-flex items-center gap-1"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    {selectedBooking.whatsapp}
                  </a>
                </div>
                <div>
                  <span className="text-[10px] font-mono uppercase text-[#8E8E8E] block">
                    Schedule
                  </span>
                  <span className="font-mono font-bold text-[#171717]">
                    {selectedBooking.preferredDate} · {selectedBooking.preferredTime}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-mono uppercase text-[#8E8E8E] block">
                    Location
                  </span>
                  <span className="font-bold text-[#171717]">{selectedBooking.location}</span>
                </div>
              </div>

              {/* Financial Breakdown */}
              <div className="p-4 rounded-2xl bg-[#ECFDF3]/60 border border-[#ABEFC6] space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span>Base Package</span>
                  <span className="font-mono font-bold">
                    {formatINR(selectedBooking.basePrice)}
                  </span>
                </div>
                {selectedBooking.extraHours > 0 && (
                  <div className="flex justify-between">
                    <span>Extra Hours ({selectedBooking.extraHours} hr)</span>
                    <span className="font-mono font-bold">
                      +{formatINR(selectedBooking.extraHoursCost)}
                    </span>
                  </div>
                )}
                {selectedBooking.cameraAddonSelected && (
                  <div className="flex justify-between">
                    <span>Nikon Z6 Pro Camera Add-on</span>
                    <span className="font-mono font-bold">
                      +{formatINR(selectedBooking.cameraAddonCost)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-[#ABEFC6] font-extrabold text-sm text-[#171717]">
                  <span>Total Booking Amount</span>
                  <span className="font-mono">{formatINR(selectedBooking.totalAmount)}</span>
                </div>
                <div className="flex justify-between font-extrabold text-[#027A48]">
                  <span>{selectedBooking.advancePercentage}% Advance</span>
                  <span className="font-mono">{formatINR(selectedBooking.advanceAmount)}</span>
                </div>
                <div className="flex justify-between text-[#05603A]">
                  <span>Remaining Balance</span>
                  <span className="font-mono font-bold">
                    {formatINR(selectedBooking.balanceAmount)}
                  </span>
                </div>
                {selectedBooking.upiTransactionId && (
                  <div className="pt-2 border-t border-[#ABEFC6] flex justify-between">
                    <span>Customer UTR / Ref ID</span>
                    <span className="font-mono font-bold text-[#2C72B2]">
                      {selectedBooking.upiTransactionId}
                    </span>
                  </div>
                )}
              </div>

              {/* Dynamic Requirements */}
              {selectedBooking.requirements &&
                Object.keys(selectedBooking.requirements).length > 0 && (
                  <div className="p-4 rounded-2xl bg-white border border-[#EAEAE7] space-y-2">
                    <h4 className="text-[11px] font-mono uppercase text-[#2C72B2] font-bold">
                      Package-Specific Requirements
                    </h4>
                    <div className="space-y-2 text-xs">
                      {Object.entries(selectedBooking.requirements).map(([k, v]) =>
                        v ? (
                          <div key={k} className="flex flex-col sm:flex-row sm:gap-2">
                            <span className="font-mono text-[#8E8E8E] capitalize min-w-[140px]">
                              {k.replace(/([A-Z])/g, " $1")}:
                            </span>
                            <span className="text-[#171717] font-medium break-all">
                              {String(v).startsWith("http") ? (
                                <a
                                  href={String(v)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#2C72B2] underline"
                                >
                                  {String(v)}
                                </a>
                              ) : (
                                String(v)
                              )}
                            </span>
                          </div>
                        ) : null
                      )}
                    </div>
                  </div>
                )}

              {selectedBooking.additionalMessage && (
                <div className="p-3.5 rounded-2xl bg-[#FAFAF8] border border-[#EAEAE7] text-xs">
                  <span className="font-mono uppercase text-[#8E8E8E] block mb-1">
                    Customer Note
                  </span>
                  <p className="text-[#171717]">{selectedBooking.additionalMessage}</p>
                </div>
              )}

              {/* Status & Payment Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-[#6F6F6F] mb-1">
                    Booking Status
                  </label>
                  <select
                    value={selectedBooking.bookingStatus}
                    onChange={(e) =>
                      handleUpdateBooking(selectedBooking._id, {
                        bookingStatus: e.target.value as any,
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-[#FAFAF8] border border-[#EAEAE7]"
                  >
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase text-[#6F6F6F] mb-1">
                    Payment Status
                  </label>
                  <select
                    value={selectedBooking.paymentStatus}
                    onChange={(e) =>
                      handleUpdateBooking(selectedBooking._id, {
                        paymentStatus: e.target.value as any,
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-[#FAFAF8] border border-[#EAEAE7]"
                  >
                    <option value="pending_payment">Pending Payment</option>
                    <option value="pending_verification">Pending Verification</option>
                    <option value="advance_paid">50% Advance Paid</option>
                    <option value="fully_paid">Fully Paid (100%)</option>
                    <option value="refunded">Refunded</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-[#6F6F6F] mb-1">
                  Internal Crew / Admin Notes
                </label>
                <textarea
                  rows={2}
                  value={detailNotes}
                  onChange={(e) => setDetailNotes(e.target.value)}
                  placeholder="Assigned videographer, camera gear notes..."
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#FAFAF8] border border-[#EAEAE7]"
                />
              </div>
            </div>

            <div className="p-4 sm:p-5 border-t border-[#EAEAE7] bg-[#FAFAF8] flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="px-4 py-2 rounded-full bg-white border border-[#EAEAE7] text-xs font-mono text-[#6F6F6F]"
              >
                Close
              </button>
              <Button
                size="sm"
                disabled={savingBooking}
                onClick={() =>
                  handleUpdateBooking(selectedBooking._id, { adminNotes: detailNotes })
                }
              >
                {savingBooking ? "SAVING..." : "SAVE NOTES"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* PACKAGE EDITOR MODAL                                             */}
      {/* ================================================================ */}
      {editingPkg && (
        <div
          data-lenis-prevent="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setEditingPkg(null)}
        >
          <div
            data-lenis-prevent="true"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl border border-[#EAEAE7] shadow-2xl max-w-2xl w-full h-[88vh] max-h-[820px] flex flex-col overflow-hidden"
          >
            <div className="p-5 sm:p-6 border-b border-[#EAEAE7] flex items-center justify-between shrink-0">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#2C72B2] font-bold">
                  Dynamic Package Pricing Editor
                </span>
                <h2 className="text-xl font-black text-[#171717]">
                  Edit: {editingPkg.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingPkg(null)}
                className="p-2 rounded-xl text-[#8E8E8E] hover:text-[#171717]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSavePackage}
              className="flex-1 min-h-0 flex flex-col overflow-hidden"
            >
              <div
                data-lenis-prevent="true"
                className="flex-1 min-h-0 overflow-y-auto admin-scroll p-5 sm:p-6 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">
                      Package Title
                    </label>
                    <input
                      type="text"
                      required
                      value={editingPkg.title}
                      onChange={(e) =>
                        setEditingPkg({ ...editingPkg, title: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#FAFAF8] border border-[#EAEAE7]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">
                      Badge Label
                    </label>
                    <input
                      type="text"
                      value={editingPkg.badge}
                      onChange={(e) =>
                        setEditingPkg({ ...editingPkg, badge: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#FAFAF8] border border-[#EAEAE7]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">
                    Subtitle
                  </label>
                  <input
                    type="text"
                    value={editingPkg.subtitle}
                    onChange={(e) =>
                      setEditingPkg({ ...editingPkg, subtitle: e.target.value })
                    }
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#FAFAF8] border border-[#EAEAE7]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">
                      Duration Label
                    </label>
                    <input
                      type="text"
                      value={editingPkg.durationLabel}
                      onChange={(e) =>
                        setEditingPkg({ ...editingPkg, durationLabel: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#FAFAF8] border border-[#EAEAE7]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">
                      Delivery Label
                    </label>
                    <input
                      type="text"
                      value={editingPkg.deliveryLabel}
                      onChange={(e) =>
                        setEditingPkg({ ...editingPkg, deliveryLabel: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#FAFAF8] border border-[#EAEAE7]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">
                      Extra Hour Rate (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editingPkg.extraHourRate}
                      onChange={(e) =>
                        setEditingPkg({
                          ...editingPkg,
                          extraHourRate: Number(e.target.value),
                        })
                      }
                      className="w-full px-3.5 py-2 text-xs font-mono rounded-xl bg-[#FAFAF8] border border-[#EAEAE7]"
                    />
                  </div>
                </div>

                {/* Location Prices or Editing Tiers */}
                {editingPkg.pricingType === "editing_tiered" ? (
                  <div className="space-y-2">
                    <label className="block text-xs font-mono uppercase text-[#2C72B2] font-bold">
                      Editing Tier Prices (₹)
                    </label>
                    {editingPkg.editingTiers.map((tier, idx) => (
                      <div
                        key={tier.id}
                        className="grid grid-cols-12 gap-2 items-center bg-[#FAFAF8] p-2.5 rounded-xl border border-[#EAEAE7]"
                      >
                        <input
                          type="text"
                          value={tier.label}
                          onChange={(e) => {
                            const next = [...editingPkg.editingTiers];
                            next[idx] = { ...next[idx], label: e.target.value };
                            setEditingPkg({ ...editingPkg, editingTiers: next });
                          }}
                          className="col-span-5 px-2.5 py-1.5 text-xs rounded-lg bg-white border border-[#EAEAE7]"
                        />
                        <input
                          type="text"
                          value={tier.description}
                          onChange={(e) => {
                            const next = [...editingPkg.editingTiers];
                            next[idx] = { ...next[idx], description: e.target.value };
                            setEditingPkg({ ...editingPkg, editingTiers: next });
                          }}
                          className="col-span-4 px-2.5 py-1.5 text-xs rounded-lg bg-white border border-[#EAEAE7]"
                        />
                        <input
                          type="number"
                          min={0}
                          value={tier.price}
                          onChange={(e) => {
                            const next = [...editingPkg.editingTiers];
                            next[idx] = { ...next[idx], price: Number(e.target.value) };
                            setEditingPkg({ ...editingPkg, editingTiers: next });
                          }}
                          className="col-span-3 px-2.5 py-1.5 text-xs font-mono font-bold rounded-lg bg-white border border-[#EAEAE7]"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-mono uppercase text-[#2C72B2] font-bold">
                        Location Prices (₹)
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingPkg({
                            ...editingPkg,
                            locationPrices: [
                              ...editingPkg.locationPrices,
                              { location: "", price: 2000 },
                            ],
                          })
                        }
                        className="text-[11px] font-mono text-[#2C72B2] hover:underline flex items-center gap-1 font-bold"
                      >
                        <Plus className="w-3 h-3" /> Add Location
                      </button>
                    </div>
                    {editingPkg.locationPrices.map((lp, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 bg-[#FAFAF8] p-2 rounded-xl border border-[#EAEAE7]"
                      >
                        <input
                          type="text"
                          value={lp.location}
                          placeholder="Location name"
                          onChange={(e) => {
                            const next = [...editingPkg.locationPrices];
                            next[idx] = { ...next[idx], location: e.target.value };
                            setEditingPkg({ ...editingPkg, locationPrices: next });
                          }}
                          className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-white border border-[#EAEAE7]"
                        />
                        <input
                          type="number"
                          min={0}
                          value={lp.price}
                          onChange={(e) => {
                            const next = [...editingPkg.locationPrices];
                            next[idx] = { ...next[idx], price: Number(e.target.value) };
                            setEditingPkg({ ...editingPkg, locationPrices: next });
                          }}
                          className="w-28 px-3 py-1.5 text-xs font-mono font-bold rounded-lg bg-white border border-[#EAEAE7]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = editingPkg.locationPrices.filter(
                              (_, i) => i !== idx
                            );
                            setEditingPkg({ ...editingPkg, locationPrices: next });
                          }}
                          className="p-1.5 text-[#8E8E8E] hover:text-[#D92D20]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">
                    Package Features (One bullet per line)
                  </label>
                  <textarea
                    rows={4}
                    value={pkgFeaturesText}
                    onChange={(e) => setPkgFeaturesText(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#FAFAF8] border border-[#EAEAE7]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">
                    Additional Notes (One per line)
                  </label>
                  <textarea
                    rows={2}
                    value={pkgNotesText}
                    onChange={(e) => setPkgNotesText(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#FAFAF8] border border-[#EAEAE7]"
                  />
                </div>

                <label className="flex items-center gap-2 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={editingPkg.active}
                    onChange={(e) =>
                      setEditingPkg({ ...editingPkg, active: e.target.checked })
                    }
                    className="w-4 h-4 rounded text-[#2C72B2]"
                  />
                  <span className="text-xs font-mono text-[#171717]">
                    Active on public /photography-booking page
                  </span>
                </label>
              </div>

              <div className="p-4 sm:p-5 border-t border-[#EAEAE7] bg-[#FAFAF8] flex items-center justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingPkg(null)}
                  className="px-4 py-2 rounded-full bg-white border border-[#EAEAE7] text-xs font-mono text-[#6F6F6F]"
                >
                  Cancel
                </button>
                <Button type="submit" disabled={savingPkg} size="sm">
                  {savingPkg ? "SAVING..." : "SAVE PACKAGE"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Booking Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Photography Booking"
        itemName={
          deleteTarget ? `${deleteTarget.bookingCode} (${deleteTarget.fullName})` : ""
        }
        message="Are you sure you want to permanently delete this booking record?"
        isDeleting={isDeleting}
        onConfirm={handleDeleteBooking}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
