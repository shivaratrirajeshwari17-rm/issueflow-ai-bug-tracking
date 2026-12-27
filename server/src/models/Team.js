import mongoose from "mongoose";

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    managerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    memberIds: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], default: [] }
  },
  { timestamps: true }
);

teamSchema.index({ memberIds: 1 });

export const Team = mongoose.model("Team", teamSchema);
