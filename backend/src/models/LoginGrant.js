import mongoose from "mongoose";

const schema = new mongoose.Schema({
  digest: { type: String, required: true, unique: true },
  challenge: { type: String, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  role: { type: String, enum: ["company", "candidate"], required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});

export default mongoose.model("LoginGrant", schema);
