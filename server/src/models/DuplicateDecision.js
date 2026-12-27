import mongoose from "mongoose";

const duplicateDecisionSchema = new mongoose.Schema(
  {
    sourceBugId: { type: mongoose.Schema.Types.ObjectId, ref: "Bug", required: true },
    candidateBugId: { type: mongoose.Schema.Types.ObjectId, ref: "Bug", required: true },
    decision: { type: String, enum: ["duplicate", "not_duplicate"], required: true },
    reviewerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
  },
  { timestamps: true }
);

duplicateDecisionSchema.index({ sourceBugId: 1, candidateBugId: 1 }, { unique: true });

export const DuplicateDecision = mongoose.model("DuplicateDecision", duplicateDecisionSchema);
