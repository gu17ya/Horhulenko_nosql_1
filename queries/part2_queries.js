// queries/part2_queries.js

db = db.getSiblingDB("spotify");

// Завдання 1 — треки для вечірки
print("=== Party tracks ===");
db.tracks.find({
  "audio_features.danceability": { $gt: 0.7 },
  "audio_features.energy": { $gt: 0.7 },
  duration_ms: { $gte: 180000, $lte: 300000 }
}).limit(10).forEach(printjson);

// Завдання 2 — виконавці зі стабільно популярними треками
print("=== Consistently popular artists ===");
db.tracks.aggregate([
  { $unwind: "$artists" },
  {
    $group: {
      _id: "$artists",
      trackCount: { $sum: 1 },
      minPopularity: { $min: "$popularity" },
      avgPopularity: { $avg: "$popularity" }
    }
  },
  { $match: { trackCount: { $gte: 3 }, minPopularity: { $gte: 60 } } },
  {
    $project: {
      _id: 0,
      artist: "$_id",
      trackCount: 1,
      minPopularity: { $round: ["$minPopularity", 1] },
      avgPopularity: { $round: ["$avgPopularity", 1] }
    }
  },
  { $sort: { avgPopularity: -1 } },
  { $limit: 20 }
]).forEach(printjson);

// Завдання 3 — нетипові треки за темпом
print("=== Tempo outliers ===");
db.tracks.aggregate([
  {
    $group: {
      _id: "$track_genre",
      avg_tempo: { $avg: "$audio_features.tempo" },
      stddev_tempo: { $stdDevPop: "$audio_features.tempo" },
      tracks: {
        $push: {
          _id: "$_id",
          track_name: "$track_name",
          popularity: "$popularity",
          artists: "$artists",
          audio_features: { tempo: "$audio_features.tempo" }
        }
      }
    }
  },
  {
    $addFields: {
      outlier_threshold: {
        $add: ["$avg_tempo", { $multiply: [2, "$stddev_tempo"] }]
      }
    }
  },
  {
    $addFields: {
      outlier_tracks: {
        $filter: {
          input: "$tracks",
          as: "t",
          cond: { $gt: ["$$t.audio_features.tempo", "$outlier_threshold"] }
        }
      }
    }
  },
  { $match: { "outlier_tracks.0": { $exists: true } } },
  {
    $project: {
      _id: 0,
      genre: "$_id",
      avg_tempo: { $round: ["$avg_tempo", 1] },
      outlier_threshold: { $round: ["$outlier_threshold", 1] },
      outlier_tracks: 1
    }
  }
]).forEach(printjson);

// Завдання 4 — фонові треки для роботи
print("=== Background work tracks ===");
db.tracks.find({
  "audio_features.loudness": { $lt: -10 },
  "audio_features.speechiness": { $lt: 0.1 },
  "audio_features.instrumentalness": { $gt: 0.5 },
  explicit: false
}).limit(10).forEach(printjson);
