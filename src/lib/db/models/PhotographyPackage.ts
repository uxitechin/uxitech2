import mongoose, { Schema, Document, Model } from "mongoose";

export interface ILocationPrice {
  location: string;
  price: number;
}

export interface IEditingTier {
  id: string;
  label: string;
  description: string;
  price: number;
}

export interface IPhotographyPackage extends Document {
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
  locationPrices: ILocationPrice[];
  editingTiers: IEditingTier[];
  extraHourRate: number;
  allowCameraAddon: boolean;
  active: boolean;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const LocationPriceSchema = new Schema<ILocationPrice>(
  {
    location: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const EditingTierSchema = new Schema<IEditingTier>(
  {
    id: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const PhotographyPackageSchema = new Schema<IPhotographyPackage>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    numberLabel: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, required: true, trim: true },
    badge: { type: String, trim: true, default: "" },
    pricingType: {
      type: String,
      enum: ["location_fixed", "location_hourly", "editing_tiered"],
      required: true,
    },
    durationLabel: { type: String, trim: true, default: "" },
    deliveryLabel: { type: String, trim: true, default: "" },
    features: { type: [String], default: [] },
    additionalNotes: { type: [String], default: [] },
    locationPrices: { type: [LocationPriceSchema], default: [] },
    editingTiers: { type: [EditingTierSchema], default: [] },
    extraHourRate: { type: Number, default: 0, min: 0 },
    allowCameraAddon: { type: Boolean, default: true },
    active: { type: Boolean, default: true, index: true },
    order: { type: Number, default: 1, index: true },
  },
  {
    timestamps: true,
  }
);

export const PhotographyPackage: Model<IPhotographyPackage> =
  mongoose.models.PhotographyPackage ||
  mongoose.model<IPhotographyPackage>(
    "PhotographyPackage",
    PhotographyPackageSchema
  );

export default PhotographyPackage;
