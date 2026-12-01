import { Router } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { parse } from 'csv-parse/sync';
import Playlist from '../models/Playlist.js';
import Song from '../models/Song.js';
import { addSong } from '../services/songService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { httpError } from '../utils/httpError.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024 },
});

const checkId = (req, _res, next) =>
  mongoose.isValidObjectId(req.params.id)
    ? next()
    : next(httpError(400, 'Invalid id'));

// List playlists with song counts
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const playlists = await Playlist.find().sort('-createdAt').lean();
    const counts = await Song.aggregate([
      { $group: { _id: '$playlist', count: { $sum: 1 } } },
    ]);
    const map = new Map(counts.map((c) => [String(c._id), c.count]));
    res.json(
      playlists.map((p) => ({ ...p, songCount: map.get(String(p._id)) || 0 }))
    );
  })
);

// Create playlist
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { name, description } = req.body;
    if (!name?.trim()) throw httpError(400, 'Playlist name is required');
    res.status(201).json(await Playlist.create({ name, description }));
  })
);

// Get playlist + songs
router.get(
  '/:id',
  checkId,
  asyncHandler(async (req, res) => {
    const playlist = await Playlist.findById(req.params.id).lean();
    if (!playlist) throw httpError(404, 'Playlist not found');
    const songs = await Song.find({ playlist: playlist._id })
      .sort('position')
      .lean();
    res.json({ ...playlist, songs });
  })
);

// Delete playlist and its songs
router.delete(
  '/:id',
  checkId,
  asyncHandler(async (req, res) => {
    const p = await Playlist.findByIdAndDelete(req.params.id);
    if (!p) throw httpError(404, 'Playlist not found');
    await Song.deleteMany({ playlist: p._id });
    res.json({ ok: true });
  })
);

// Add one song by link
router.post(
  '/:id/songs',
  checkId,
  asyncHandler(async (req, res) => {
    if (!(await Playlist.exists({ _id: req.params.id }))) {
      throw httpError(404, 'Playlist not found');
    }
    res.status(201).json(await addSong(req.params.id, req.body.url));
  })
);

// Import songs from CSV (header: url,title — title is optional)
router.post(
  '/:id/import',
  checkId,
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!(await Playlist.exists({ _id: req.params.id }))) {
      throw httpError(404, 'Playlist not found');
    }
    if (!req.file) throw httpError(400, 'CSV file is required');

    let rows;
    try {
      rows = parse(req.file.buffer, {
        columns: (h) => h.map((x) => x.trim().toLowerCase()),
        skip_empty_lines: true,
        bom: true,
        trim: true,
      });
    } catch {
      throw httpError(400, 'Could not read CSV. Use a header row: url,title');
    }
    if (rows.length > 200) throw httpError(400, 'Max 200 rows per import');

    const added = [];
    const skipped = [];
    for (const [i, row] of rows.entries()) {
      const url = row.url || row.link;
      try {
        added.push(await addSong(req.params.id, url, row.title || undefined));
      } catch (e) {
        skipped.push({ row: i + 2, url, reason: e.message });
      }
    }
    res.json({ addedCount: added.length, skipped });
  })
);

// Reorder: body { order: [songId, songId, ...] }
router.patch(
  '/:id/reorder',
  checkId,
  asyncHandler(async (req, res) => {
    const { order } = req.body;
    if (!Array.isArray(order)) throw httpError(400, 'order must be an array');
    if (order.length > 0) {
      await Song.bulkWrite(
        order.map((songId, position) => ({
          updateOne: {
            filter: { _id: songId, playlist: req.params.id },
            update: { position },
          },
        }))
      );
    }
    res.json({ ok: true });
  })
);

export default router;
