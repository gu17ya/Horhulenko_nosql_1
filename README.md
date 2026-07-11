# Horhulenko_nosql_1

MongoDB homework assignment — Spotify Tracks Dataset.

## Prerequisites

- Python 3.12+ — https://python.org/downloads (при встановленні обов'язково поставити галочку **Add Python to PATH**)
- mongosh 2.9+ — `winget install MongoDB.Shell` (Windows) або https://www.mongodb.com/try/download/shell
- Акаунт MongoDB Atlas — https://mongodb.com/atlas
- Акаунт Kaggle — https://www.kaggle.com

## Налаштування оточення

1. Клонувати репозиторій
2. Встановити залежності:
```bash
pip install -r requirements.txt
```
3. Створити `.env` у корені проекту:
MONGO_URI=mongodb+srv://<user>:<password>@cluster-hw-1.zim3fwl.mongodb.net/?appName=Cluster-HW-1
4. Завантажити датасет з Kaggle: https://www.kaggle.com/datasets/maharshipandya/-spotify-tracks-dataset
   Покласти `dataset.csv` у корінь проекту.

## Порядок запуску скриптів

```bash
python scripts/01_load_data.py
mongosh "YOUR_URI" --file scripts/02_transform.js
mongosh "YOUR_URI" --file queries/part2_queries.js
mongosh "YOUR_URI" --file part3_analytics.js
mongosh "YOUR_URI" --file part4_indexes.js
```

## Схема документа (колекція tracks)

```json
{
  "_id": "ObjectId",
  "track_id": "string",
  "track_name": "string",
  "album_name": "string",
  "explicit": "bool",
  "popularity": "int",
  "duration_ms": "int",
  "duration_sec": "float",
  "track_genre": "string",
  "popularity_tier": "high | medium | low",
  "artists": ["string"],
  "audio_features": {
    "danceability": "float",
    "energy": "float",
    "loudness": "float",
    "speechiness": "float",
    "acousticness": "float",
    "instrumentalness": "float",
    "liveness": "float",
    "valence": "float",
    "tempo": "float",
    "key": "int",
    "mode": "int",
    "time_signature": "int"
  }
}
```

## Теоретичні питання

### Частина 1

**1. Чому audio_features винесені в окремий об'єкт?**

Коли я дивився на плоску структуру в CSV — 12 аудіополів просто розкидані поруч з назвою треку і жанром — одразу зрозумів що це незручно. У MongoDB є сенс згрупувати все що стосується звуку в один об'єкт `audio_features`. Тоді якщо потрібна лише аналітика по звуку — можна витягнути `audio_features: 1` одним словом, а не перераховувати всі 12 полів. Плюс схема стає читабельною — одразу видно що до чого відноситься.

Проблема виникає коли треба індексувати вкладені поля — доводиться писати повний шлях `audio_features.danceability` замість просто `danceability`. Але це прийнятна ціна за чисту структуру.

**2. Чому виконавці зберігаються як масив?**

Бо трек може мати кількох виконавців — наприклад `["Bring Me The Horizon", "Death Stranding: Timefall"]` з результатів завдання 3. Якби зберігати як рядок через крапку з комою — пошук по конкретному артисту потребував би regex, що повільно і не використовує індекси. Масив дає змогу використовувати `$unwind` для розгортання і `$group` для агрегації по артисту — саме так і зроблено в частинах 2 і 3.

**3. $out vs $merge**

`$out` — це повна заміна колекції. Якщо колекція існує, вона видаляється і створюється заново. Саме тому я використав його в `02_transform.js` — мені потрібно щоразу отримувати чисту `tracks` з правильною схемою.

`$merge` — м'якший варіант: можна оновлювати існуючі документи або додавати нові без знищення колекції. Підходить якщо дані оновлюються інкрементально, наприклад щодня додаються нові треки.

### Частина 2

**1. Для чого використовується $unwind?**

`$unwind` розгортає масив у окремі документи. Якщо трек має `artists: ["A", "B"]` — після `$unwind` це два окремих документи з `artists: "A"` і `artists: "B"`. Без цього не можна зробити `$group` по артисту — MongoDB не вміє групувати по елементах масиву напряму. Використовував це в завданні 2 частини 2 і в топ-10 артистів частини 3.

**2. $stdDevPop vs $stdDevSamp**

`$stdDevPop` рахує стандартне відхилення для всієї генеральної сукупності (ділить на N). `$stdDevSamp` — для вибірки (ділить на N-1), що дає незміщену оцінку коли є тільки частина даних.

У завданні 3 частини 2 я використав `$stdDevPop` — бо в колекції є всі треки кожного жанру, а не їх вибірка. Ділити на N-1 тут немає сенсу.

### Частина 3

**1. Вплив порогу кількості треків у запиті 1**

При порозі 1 в топ потраплять виконавці з одним випадково дуже популярним треком — це не показник стабільної популярності. При порозі 50+ залишаться лише великі артисти з великою дискографією — список стане дуже вузьким і "мейнстримним". Поріг 5 — розумний баланс: відсікає випадкові сплески але не обмежує тільки суперзірками.

**2. Вплив порогу жанрів у запиті 3**

При порозі 50 в результати можуть потрапити нішеві жанри де висока середня танцювальність — просто випадковість через малу кількість треків. При порозі 100 результати надійніші статистично. У моєму випадку найтанцювальнішим жанром з порогом 100 виявився `dancehall` — що логічно вже з назви.

## Частина 4 — Аналіз індексів

### Завдання 1

Запустив `explain("executionStats")` до і після створення індексу.

**До індексу:**
| Поле | Значення |
|------|----------|
| stage | COLLSCAN |
| totalDocsExamined | 113999 |
| totalKeysExamined | 0 |
| executionTimeMillis | 130 |

MongoDB просканувала всю колекцію — 113999 документів — щоб знайти 354 відповідних.

**Після створення індексу** `{track_genre: 1, "audio_features.danceability": 1, popularity: -1}`:

| Поле | Значення |
|------|----------|
| stage | FETCH → IXSCAN |
| totalDocsExamined | 354 |
| totalKeysExamined | 354 |
| executionTimeMillis | 2 |
| indexName | track_genre_1_audio_features.danceability_1_popularity_-1 |

Час впав з 130 ms до 2ms — у 65 разів. MongoDB тепер читає тільки потрібні документи через індекс.

Індекс використовується — це підтверджує `inputStage.stage: "IXSCAN"` і назва індексу в полі `indexName`.

### Завдання 2

Створив складений індекс для пошуку фонової музики:
```javascript
{ "audio_features.instrumentalness": 1, "audio_features.speechiness": 1, explicit: 1 }
```

З explain():
| Поле | Значення |
|------|----------|
| stage | FETCH → IXSCAN |
| totalDocsExamined | 16141 |
| totalKeysExamined | 16844 |
| executionTimeMillis | 36 |
| indexName | audio_features.instrumentalness_1_audio_features.speechiness_1_explicit_1 |

`stage: IXSCAN` підтверджує що індекс використовується.

### Завдання 3 — Covered Query

Запит без проєкції:
```javascript
db.tracks.find({ track_genre: "pop", popularity: { $gte: 70 } })
```
**Не є covered query** — MongoDB повертає весь документ і змушена робити FETCH з диска навіть якщо індекс містить потрібні поля фільтрації.

Запит з проєкцією тільки на поля індексу:
```javascript
db.tracks.find(
  { track_genre: "pop", popularity: { $gte: 70 } },
  { _id: 0, track_genre: 1, popularity: 1 }
)
```

**Є covered query.** Підтверджується explain():

| Поле | Значення |
|------|----------|
| stage | PROJECTION_COVERED |
| totalDocsExamined | 0 |
| totalKeysExamined | 620 |
| executionTimeMillis | 1 |

`totalDocsExamined: 0` — MongoDB не звернулась до жодного документа в колекції. Всі дані отримані виключно з індексу.
