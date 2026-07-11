// part3_analytics.js

db = db.getSiblingDB("spotify");

// Завдання 1 — топ-10 виконавців за середньою популярністю
print("=== Top 10 artists by avg popularity ===");
db.tracks.aggregate([
  { $unwind: "$artists" },
  {
    $group: {
      _id: "$artists",
      trackCount: { $sum: 1 },
      avgPopularity: { $avg: "$popularity" }
    }
  },
  { $match: { trackCount: { $gte: 5 } } },
  { $sort: { avgPopularity: -1 } },
  { $limit: 10 },
  {
    $project: {
      _id: 0,
      artist: "$_id",
      avgPopularity: { $round: ["$avgPopularity", 1] }
    }
  }
]).forEach(printjson);

// Завдання 2 — розподіл за настроєм
print("=== Mood distribution ===");
db.tracks.aggregate([
  {
    $addFields: {
      mood: {
        $switch: {
          branches: [
            {
              case: {
                $and: [
                  { $gte: ["$audio_features.valence", 0.5] },
                  { $gte: ["$audio_features.energy", 0.5] }
                ]
              },
              then: "happy"
            },
            {
              case: {
                $and: [
                  { $lt: ["$audio_features.valence", 0.5] },
                  { $gte: ["$audio_features.energy", 0.5] }
                ]
              },
              then: "angry"
            },
            {
              case: {
                $and: [
                  { $gte: ["$audio_features.valence", 0.5] },
                  { $lt: ["$audio_features.energy", 0.5] }
                ]
              },
              then: "calm"
            }
          ],
          default: "sad"
        }
      }
    }
  },
  { $group: { _id: "$mood", count: { $sum: 1 } } },
  { $project: { _id: 0, mood: "$_id", count: 1 } },
  { $sort: { count: -1 } }
]).forEach(printjson);

// Завдання 3 — найтанцювальніший жанр
print("=== Most danceable genre ===");
db.tracks.aggregate([
  {
    $group: {
      _id: "$track_genre",
      avg_danceability: { $avg: "$audio_features.danceability" },
      avg_energy: { $avg: "$audio_features.energy" },
      avg_valence: { $avg: "$audio_features.valence" },
      trackCount: { $sum: 1 }
    }
  },
  { $match: { trackCount: { $gte: 100 } } },
  {
    $project: {
      _id: 0,
      genre: "$_id",
      avg_danceability: { $round: ["$avg_danceability", 3] },
      avg_energy: { $round: ["$avg_energy", 3] },
      avg_valence: { $round: ["$avg_valence", 3] },
      trackCount: 1
    }
  },
  { $sort: { avg_danceability: -1 } }
]).forEach(printjson);
