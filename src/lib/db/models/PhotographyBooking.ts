import mongoose, { Schema, Document, Model } from "mongoose";

export interface IPhotographyBooking extends Document {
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
  paymentMethod: "upi" | "cashfree" | "whatsapp_assist";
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
  createdAt: Date;
  updatedAt: Date;
}

const PhotographyBookingSchema = new Schema<IPhotographyBooking>(
  {
    bookingCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    packageCode: { type: String, required: true, trim: true, index: true },
    packageTitle: { type: String, required: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true, index: true },
    whatsapp: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, default: "" },
    location: { type: String, required: true, trim: true },
    additionalMessage: { type: String, trim: true, default: "" },
    preferredDate: { type: String, required: true, trim: true, index: true },
    preferredTime: { type: String, required: true, trim: true },
    requirements: { type: Schema.Types.Mixed, default: {} },
    basePrice: { type: Number, required: true, min: 0 },
    extraHours: { type: Number, default: 0, min: 0 },
    extraHourRate: { type: Number, default: 0, min: 0 },
    extraHoursCost: { type: Number, default: 0, min: 0 },
    cameraAddonSelected: { type: Boolean, default: false },
    cameraAddonCost: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    advancePercentage: { type: Number, default: 50 },
    advanceAmount: { type: Number, required: true, min: 0 },
    balanceAmount: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ["upi", "cashfree", "whatsapp_assist"],
      default: "upi",
    },
    upiTransactionId: { type: String, trim: true, default: "" },
    paymentStatus: {
      type: String,
      enum: [
        "pending_payment",
        "pending_verification",
        "advance_paid",
        "fully_paid",
        "refunded",
      ],
      default: "pending_verification",
      index: true,
    },
    bookingStatus: {
      type: String,
      enum: ["pending", "confirmed", "in_progress", "completed", "cancelled"],
      default: "pending",
      index: true,
    },
    adminNotes: { type: String, trim: true, default: "" },
  },
  {
    timestamps: true,
  }
);

PhotographyBookingSchema.index({ createdAt: -1 });
PhotographyBookingSchema.index({ bookingStatus: 1, createdAt: -1 });

export const PhotographyBooking: Model<IPhotographyBooking> =
  mongoose.models.PhotographyBooking ||
  mongoose.model<IPhotographyBooking>(
    "PhotographyBooking",
    PhotographyBookingSchema
  );

export default PhotographyBooking;
