import mongoose from "mongoose";

const commentSchema = new mongoose.Schema(
  {
    bugId: { type: mongoose.Schema.Types.ObjectId, ref: "Bug", required: true, index: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    body: { type: String, required: true, trim: true, maxlength: 5000 }
  },
  { timestamps: true }
);

commentSchema.index({ bugId: 1, createdAt: 1 });
export const Comment = mongoose.model("Comment", commentSchema);
