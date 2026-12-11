import mongoose, { Schema, Document, Model } from "mongoose";

export interface IPhotographySettings extends Document {
  key: string;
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
  createdAt: Date;
  updatedAt: Date;
}

const PhotographySettingsSchema = new Schema<IPhotographySettings>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: "default",
    },
    cameraAddonName: {
      type: String,
      default: "Nikon Z6 Professional Camera",
      trim: true,
    },
    cameraAddonPrice: {
      type: Number,
      default: 2000,
      min: 0,
    },
    cameraAddonDescription: {
      type: String,
      default:
        "Upgrade your shoot to full-frame Nikon Z6 professional mirrorless camera quality for any one selected shooting package.",
      trim: true,
    },
    advancePercentage: {
      type: Number,
      default: 50,
      min: 1,
      max: 100,
    },
    minAdvanceDays: {
      type: Number,
      default: 2,
      min: 0,
    },
    contactPhone1: {
      type: String,
      default: "+91 9391781748",
      trim: true,
    },
    contactPhone2: {
      type: String,
      default: "+91 95022 67273",
      trim: true,
    },
    whatsappNumber: {
      type: String,
      default: "919391781748",
      trim: true,
    },
    upiId: {
      type: String,
      default: "",
      trim: true,
    },
    upiPayeeName: {
      type: String,
      default: "UXI TECH Photography",
      trim: true,
    },
    paymentMode: {
      type: String,
      enum: ["upi_manual", "cashfree"],
      default: "upi_manual",
    },
    timeSlots: {
      type: [String],
      default: [
        "09:00 AM - 10:30 AM",
        "11:00 AM - 12:30 PM",
        "02:00 PM - 03:30 PM",
        "04:30 PM - 06:00 PM (Golden Hour)",
        "06:30 PM - 08:00 PM",
      ],
    },
  },
  {
    timestamps: true,
  }
);

export const PhotographySettings: Model<IPhotographySettings> =
  mongoose.models.PhotographySettings ||
  mongoose.model<IPhotographySettings>(
    "PhotographySettings",
    PhotographySettingsSchema
  );

export default PhotographySettings;
