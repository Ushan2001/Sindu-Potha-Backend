import { Router } from 'express';
import mongoose from 'mongoose';
import Song from '../models/Song.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { httpError } from '../utils/httpError.js';

const router = Router();

router.delete(
  '/:songId',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.songId)) {
      throw httpError(400, 'Invalid id');
    }
    const s = await Song.findByIdAndDelete(req.params.songId);
    if (!s) throw httpError(404, 'Song not found');
    res.json({ ok: true });
  })
);

export default router;
