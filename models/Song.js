import mongoose from 'mongoose';

const songSchema = new mongoose.Schema(
  {
    playlist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Playlist',
      required: true,
      index: true,
    },
    videoId: { type: String, required: true },
    url: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    channel: { type: String, default: '' },
    thumbnail: { type: String, default: '' },
    position: { type: Number, default: 0 },
  },
  { timestamps: true }
);

songSchema.index({ playlist: 1, videoId: 1 }, { unique: true });

export default mongoose.model('Song', songSchema);
