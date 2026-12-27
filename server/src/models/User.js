import mongoose from "mongoose";

const skillSchema = new mongoose.Schema(
  { category: { type: String, required: true }, level: { type: Number, min: 1, max: 5, required: true } },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["Admin", "Manager", "Developer", "Reporter"], default: "Reporter" },
    skills: { type: [skillSchema], default: [] },
    capacity: { type: Number, min: 1, default: 5 },
    availability: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export const User = mongoose.model("User", userSchema);
