import PhotographyPackage from "./models/PhotographyPackage";
import PhotographySettings from "./models/PhotographySettings";

export const defaultPhotographyPackages = [
  {
    code: "car-delivery",
    numberLabel: "01",
    title: "Car Delivery Shoot",
    subtitle: "iPhone Shoot | Reel + Portrait Photography",
    badge: "Fixed Pricing",
    pricingType: "location_fixed" as const,
    durationLabel: "Full Delivery Moment",
    deliveryLabel: "Delivery within 12 hours",
    features: [
      "iPhone cinematic shoot",
      "1-minute edited reel",
      "Portrait photographs with your new car",
      "Customer's preferred song or our suggested song",
      "Express delivery within 12 hours",
    ],
    additionalNotes: [
      "Fixed pricing for car delivery shoots.",
      "Optional Nikon Z6 Professional Camera upgrade available (+₹2,000).",
    ],
    locationPrices: [
      { location: "Vijayawada", price: 2500 },
      { location: "Mangalagiri & Gannavaram", price: 2700 },
      { location: "Guntur", price: 3000 },
    ],
    editingTiers: [],
    extraHourRate: 0,
    allowCameraAddon: true,
    active: true,
    order: 1,
  },
  {
    code: "event-shoot",
    numberLabel: "02",
    title: "Birthday, Wedding & Event Shoots",
    subtitle: "Reel + Portrait Photography",
    badge: "1-Hour Package",
    pricingType: "location_hourly" as const,
    durationLabel: "1 Hour Shoot",
    deliveryLabel: "24–48 Hours Delivery",
    features: [
      "Birthday celebrations",
      "Wedding & pre-wedding event shoots",
      "Engagements, parties & other event shoots",
      "1-hour reel + portrait shooting package",
      "Extra shooting time: ₹500 per additional hour",
    ],
    additionalNotes: [
      "For custom full-day weddings or other large events, call +91 9391781748 or +91 95022 67273.",
    ],
    locationPrices: [
      { location: "Vijayawada", price: 1600 },
      { location: "Mangalagiri & Gannavaram", price: 1800 },
      { location: "Guntur", price: 2000 },
    ],
    editingTiers: [],
    extraHourRate: 500,
    allowCameraAddon: true,
    active: true,
    order: 2,
  },
  {
    code: "personal-couple",
    numberLabel: "03",
    title: "Personal Reels & Couple Shoots",
    subtitle: "Personal Reels | Hype Reels | Couple Shoots",
    badge: "1 Hr 30 Min",
    pricingType: "location_hourly" as const,
    durationLabel: "1 Hour 30 Minutes",
    deliveryLabel: "24–48 Hours Delivery",
    features: [
      "Single-person & personal hype reels",
      "Couple reels and candid photographs",
      "Creative portrait shots",
      "Choose your preferred shooting location & favourite song",
      "We can suggest beautiful locations, parks & scenic spots",
    ],
    additionalNotes: [
      "Package duration: 1 hour 30 minutes.",
      "Extra shooting time: ₹300 per additional hour.",
    ],
    locationPrices: [
      { location: "Vijayawada", price: 2000 },
      { location: "Mangalagiri & Gannavaram", price: 2200 },
    ],
    editingTiers: [],
    extraHourRate: 300,
    allowCameraAddon: true,
    active: true,
    order: 3,
  },
  {
    code: "reel-editing",
    numberLabel: "04",
    title: "Professional Reel Editing Package",
    subtitle: "Customer-Provided Video Clips",
    badge: "Editing Only – No Shooting",
    pricingType: "editing_tiered" as const,
    durationLabel: "Per Reel (Remote)",
    deliveryLabel: "24–48 Hours Delivery",
    features: [
      "Professional editing of customer-provided video clips",
      "Smooth cuts and creative transitions",
      "Music selection and audio synchronisation",
      "Cinematic colour grading",
      "Text animations and effects (as required)",
      "Final video optimised for Instagram Reels",
    ],
    additionalNotes: [
      "₹600–₹1,000 per reel depending on editing complexity, footage quality, effects and requirements.",
      "Clients must share raw footage and 2–3 reference reel links via Google Drive before editing begins.",
    ],
    locationPrices: [],
    editingTiers: [
      {
        id: "standard",
        label: "Standard Reel Edit",
        description: "Smooth cuts, music sync, clean colour grading & Instagram export",
        price: 600,
      },
      {
        id: "cinematic",
        label: "Cinematic Pro Edit",
        description: "Creative transitions, cinematic colour grading, custom captions & rhythm sync",
        price: 800,
      },
      {
        id: "complex",
        label: "High-Impact VFX & Motion Edit",
        description: "Advanced effects, speed ramps, motion graphics, logos & complex storytelling",
        price: 1000,
      },
    ],
    extraHourRate: 0,
    allowCameraAddon: false,
    active: true,
    order: 4,
  },
];

export const defaultPhotographySettings = {
  key: "default",
  cameraAddonName: "Nikon Z6 Professional Camera",
  cameraAddonPrice: 2000,
  cameraAddonDescription:
    "Additional charge for any one selected shooting package. Full-frame mirrorless cinema & crisp portrait depth.",
  advancePercentage: 50,
  minAdvanceDays: 2,
  contactPhone1: "+91 9391781748",
  contactPhone2: "+91 95022 67273",
  whatsappNumber: "919391781748",
  upiId: "",
  upiPayeeName: "UXI TECH Photography",
  paymentMode: "upi_manual" as const,
  timeSlots: [
    "09:00 AM - 10:30 AM",
    "11:00 AM - 12:30 PM",
    "02:00 PM - 03:30 PM",
    "04:30 PM - 06:00 PM (Golden Hour)",
    "06:30 PM - 08:00 PM",
  ],
};

export async function ensurePhotographySeeded() {
  const pkgCount = await PhotographyPackage.countDocuments();
  if (pkgCount === 0) {
    await PhotographyPackage.insertMany(defaultPhotographyPackages);
  }

  const settingsDoc = await PhotographySettings.findOne({ key: "default" });
  if (!settingsDoc) {
    await PhotographySettings.create(defaultPhotographySettings);
  }
}
