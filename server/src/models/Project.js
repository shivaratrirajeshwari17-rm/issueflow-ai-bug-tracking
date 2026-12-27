import mongoose from "mongoose";

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    key: { type: String, required: true, uppercase: true, trim: true, maxlength: 12 },
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: "Team", required: true },
    description: { type: String, default: "", maxlength: 2000 },
    isArchived: { type: Boolean, default: false }
  },
  { timestamps: true }
);

projectSchema.index({ key: 1 }, { unique: true });
projectSchema.index({ teamId: 1 });

export const Project = mongoose.model("Project", projectSchema);
