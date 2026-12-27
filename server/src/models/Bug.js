import mongoose from "mongoose";

const aiSchema = new mongoose.Schema(
  {
    status: { type: String, enum: ["pending", "succeeded", "failed"], default: "pending" },
    category: String,
    severity: String,
    priority: String,
    confidences: { category: Number, severity: Number, priority: Number },
    modelVersions: { category: String, severity: String, priority: String }
  },
  { _id: false }
);

const bugSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, required: true, trim: true, maxlength: 10000 },
    errorMessage: { type: String, default: "", maxlength: 5000 },
    stepsToReproduce: { type: [String], default: [] },
    expected: { type: String, default: "", maxlength: 5000 },
    actual: { type: String, default: "", maxlength: 5000 },
    environment: { type: mongoose.Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ["open", "triaged", "assigned", "in_progress", "in_review", "resolved", "closed", "reopened", "duplicate", "rejected"], default: "open", index: true },
    category: { type: String, enum: ["UI", "Backend", "Database", "Authentication", "Performance", "Other"] },
    severity: { type: String, enum: ["critical", "major", "moderate", "minor"] },
    priority: { type: String, enum: ["P0", "P1", "P2", "P3"] },
    ai: { type: aiSchema, default: () => ({ status: "pending" }) },
    contentHash: { type: String, default: "" },
    analysisRequestId: { type: String, default: "" },
    reporterId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    assigneeId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    duplicateOfId: { type: mongoose.Schema.Types.ObjectId, ref: "Bug", default: null },
    resolvedAt: Date,
    closedAt: Date
  },
  { timestamps: true, optimisticConcurrency: true }
);

bugSchema.index({ projectId: 1, status: 1 });
bugSchema.index({ assigneeId: 1, status: 1 });
bugSchema.index({ title: "text", description: "text", errorMessage: "text" });

export const Bug = mongoose.model("Bug", bugSchema);
