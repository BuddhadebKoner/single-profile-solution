import { Schema, model } from "mongoose";
import {
  ATS_PLATFORMS,
  COMPANY_CATEGORIES,
} from "../../constants/company.constants.js";

const companySchema = new Schema(
  {
    companyName: { type: String, required: true, trim: true },
    domain: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    atsPlatform: { type: String, required: true, enum: ATS_PLATFORMS },
    boardUrl: { type: String, required: true, trim: true },
    categories: {
      type: [{ type: String, enum: COMPANY_CATEGORIES }],
      default: [],
    },
    enabled: { type: Boolean, default: true },
    lastTestedAt: { type: Date, default: null },
    lastSuccessfulRunAt: { type: Date, default: null },
  },
  {
    collection: "jobfinder_company_sources",
    timestamps: true,
    versionKey: false,
  }
);

companySchema.index({ enabled: 1, categories: 1 });

export const Company = model("JobFinderCompanySource", companySchema);
