// part4_indexes.js

db = db.getSiblingDB("spotify");

// Завдання 1 — до індексу
print("=== BEFORE INDEX ===");
printjson(
  db.tracks.find({
    track_genre: "pop",
    "audio_features.danceability": { $gte: 0.7 }
  }).sort({ popularity: -1 }).explain("executionStats")
);

// Створення індексу
db.tracks.createIndex(
  { track_genre: 1, "audio_features.danceability": 1, popularity: -1 }
);
print("Index created");

// Після індексу
print("=== AFTER INDEX ===");
printjson(
  db.tracks.find({
    track_genre: "pop",
    "audio_features.danceability": { $gte: 0.7 }
  }).sort({ popularity: -1 }).explain("executionStats")
);

// Завдання 2 — складений індекс для роботи
db.tracks.createIndex(
  {
    "audio_features.instrumentalness": 1,
    "audio_features.speechiness": 1,
    explicit: 1
  }
);
print("Work index created");

printjson(
  db.tracks.find({
    "audio_features.instrumentalness": { $gt: 0.5 },
    "audio_features.speechiness": { $lt: 0.1 },
    explicit: false
  }).explain("executionStats")
);

// Завдання 3 — covered query check
print("=== COVERED QUERY CHECK ===");
printjson(
  db.tracks.find(
    { track_genre: "pop", popularity: { $gte: 70 } },
    { _id: 0, track_genre: 1, popularity: 1 }
  ).explain("executionStats")
);
