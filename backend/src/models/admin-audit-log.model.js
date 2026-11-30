import { Schema, model } from "mongoose";

const adminAuditLogSchema = new Schema(
  {
    adminUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    action: { type: String, required: true, trim: true },
    entityType: { type: String, required: true, trim: true },
    entityId: { type: String, default: null },
    details: { type: Schema.Types.Mixed, default: {} },
    createdAt: { type: Date, default: Date.now, immutable: true },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    },
  },
  {
    collection: "jobfinder_admin_audit_logs",
    versionKey: false,
  }
);

adminAuditLogSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
adminAuditLogSchema.index({ adminUserId: 1, createdAt: -1 });

export const AdminAuditLog = model(
  "JobFinderAdminAuditLog",
  adminAuditLogSchema
);
