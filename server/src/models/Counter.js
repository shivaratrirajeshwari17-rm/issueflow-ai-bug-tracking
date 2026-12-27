import mongoose from "mongoose";

const counterSchema = new mongoose.Schema(
  { projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", unique: true, required: true }, sequence: { type: Number, default: 0 } },
  { timestamps: true }
);

export const Counter = mongoose.model("Counter", counterSchema);
