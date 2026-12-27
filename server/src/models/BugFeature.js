import mongoose from "mongoose";

const bugFeatureSchema = new mongoose.Schema(
  {
    bugId: { type: mongoose.Schema.Types.ObjectId, ref: "Bug", required: true, unique: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
    embedding: { type: [Number], default: [] },
    embeddingModel: { type: String, required: true },
    errorSignature: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    contentHash: { type: String, required: true }
  },
  { timestamps: true }
);

bugFeatureSchema.index({ projectId: 1 });

export const BugFeature = mongoose.model("BugFeature", bugFeatureSchema);
