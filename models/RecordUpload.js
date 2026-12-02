import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema({
  mode: String,
  totalBatches: Number,
  status: { type: String, default: 'uploading' },
  result: mongoose.Schema.Types.Mixed,
  expiresAt: { type: Date, expires: 0 }
});
const batchSchema = new mongoose.Schema({
  uploadId: { type: mongoose.Schema.Types.ObjectId, required: true },
  index: { type: Number, required: true },
  rows: [mongoose.Schema.Types.Mixed],
  expiresAt: { type: Date, expires: 0 }
});
batchSchema.index({ uploadId: 1, index: 1 }, { unique: true });
export const RecordUpload = mongoose.models.RecordUpload || mongoose.model('RecordUpload', sessionSchema);
export const RecordUploadBatch = mongoose.models.RecordUploadBatch || mongoose.model('RecordUploadBatch', batchSchema);
