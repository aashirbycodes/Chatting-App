import mongoose from 'mongoose';
const messageSchema = new mongoose.Schema({
  chat: { type: mongoose.Schema.Types.ObjectId, ref: 'Chat', required: true, index: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['text', 'voice', 'image', 'file'], default: 'text' },
  text: String,
  fileUrl: String,
  fileName: String
}, { timestamps: true });
export default mongoose.model('Message', messageSchema);
