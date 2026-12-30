import mongoose from "mongoose";

const quantitiesSchema = new mongoose.Schema(
  {
    drum: { type: Number, min: 0, default: 0 },
    box: { type: Number, min: 0, default: 0 },
    pcs: { type: Number, min: 0, default: 0 },
  },
  { _id: false }
);

const dailyStockSchema = new mongoose.Schema(
  {
    date: {
      type: String, // YYYY-MM-DD
      required: true,
    },
    quantity: {
      type: Number,
      min: 0,
      default: 0,
    },
    quantities: {
      type: quantitiesSchema,
      default: () => ({ drum: 0, box: 0, pcs: 0 }),
    },
  },
  { _id: false }
);

const stockHistorySchema = new mongoose.Schema(
  {
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    previousQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    newQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    change: {
      type: Number,
      required: true,
    },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ["general", "petronas", "xlpower"],
      required: true,
      default: "general",
    },
    grade: {
      type: String,
      default: "",
      trim: true,
    },
    packSize: {
      type: String,
      default: "",
      trim: true,
    },
    boxCapacity: {
      type: Number,
      min: 0,
      default: 0,
    },
    unit: {
      type: String,
      enum: ["drum", "box", "pcs"],
      default: "pcs",
    },
    quantity: {
      type: Number,
      min: 0,
      default: 0,
    },
    quantities: {
      type: quantitiesSchema,
      default: () => ({ drum: 0, box: 0, pcs: 0 }),
    },
    lastStockDate: {
      type: Date,
      default: Date.now,
    },
    dailyStocks: {
      type: [dailyStockSchema],
      default: [],
    },
    stockHistory: {
      type: [stockHistorySchema],
      default: [],
    },
  },
  { timestamps: true }
);

export const Product = mongoose.model("Product", productSchema);
