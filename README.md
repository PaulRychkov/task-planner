# tasks — task planner of the activization ecosystem

Task planner for Windows and Android: a headless Go service owns the tasks, a Wails desktop client and an Android app show the same React UI. It holds any task, from a one-off errand to a spaced-repetition chain, publishes events to Kafka for the motivation bot and serves an ICS feed for external calendars. The model grew out of a planner in Google Sheets: [planer.md](planer.md).

## Features

- Topics as a tree, tasks with nine kinds of recurrence, occurrences generated ahead for a window of days.
- Moving missed occurrences with a shift of the whole repetition chain.
- Day plan with a commit, effort in minutes, priority, fixed time and reminders.
- Events: `activity_kind` says how the time of a task counts in the activity log (`useful`, the default; `unplanned` for needed time that is not work, such as the road; `rest`), `confirm_start` makes the bot ask yes/no whether a fixed-time event has really started, and `measured_by` (`workout` or empty) says that the real start and end come from workouts recorded by the band. `confirm_start` and `measured_by` need `start_time_minutes` and are cleared when the time is removed.
- Sport: a program by days, muscle groups and exercises (a cycle or fixed weekdays), the forecast of the next workouts, the history as a list and in the calendar, sets per group for a week, working weights on average or for each set. A workout measured by a band is joined with the one entered by hand. A workout stores only what was told: `sets: 0` on an exercise or a group means the number is unknown, `partial` that not all sets were told, `note` keeps the explanation, and every set of `by_set` may have a `kind` (`warmup`, `work` or `max`). Warmup sets are not working sets, a `max` set counts towards the record but not the last working weight, and a total that is only a lower bound is marked as such.
- Nutrition: meals split into products with calories, macros, fibre, vitamins, minerals, salt, flavonoids and other antioxidants; targets from the body figures and the goals; a diet score from 0 to 100 with a breakdown by part, for a day and for a period (see [Diet score](#diet-score)); dishes sorted by what is useful to know (most caloric, weakest, best in protein or fibre, saltiest and so on).
- Body and goals: weight, height, body fat, lean mass without creatine water, energy expenditure; goals that follow a measured figure and keep a log, written by the user or by the bot.
- Checkboxes switch every section and its parts on and off; the choice is shared by all devices.
- Desktop app that stays in the background: the close button hides the window, a scheduled task starts the app again when it is not running, and one instance is kept per user.
- Android app with its own copy of the data: it works offline and syncs with the server both ways. A foreground service shows what is left for today; an alarm, a periodic system job and a boot receiver bring it back after a kill, a reboot or an update.
- Three modes on both platforms, in the "App" view. By default the app always restores itself. With "Do not restore" switched on, closing asks for confirmation and then the app stays closed, while the data goes on syncing in the background. "Turn off completely" stops everything until the app is opened again.

## Diet score

`score` is a whole number from 0 to 100: the sum of the points of eight parts. Each part has full points inside its healthy range and loses them linearly as the intake moves away, the way [HEI-2020](https://epi.grants.cancer.gov/hei/hei-2020-table1.html) scores its components.

- **Calories, 20.** Full at 90–110 % of the target, none at 50 % or less and at 150 % or more. ±10 % is the tolerance the app already uses; the zero points are those of the [Nestlé Nutrition Algorithm](https://doi.org/10.3390/nu11020379).
- **Protein, 15.** Full at the target. More than the 10 points HEI-2020 gives protein foods, because the target follows body weight and the goal.
- **Total fat, 5.** Full at 90–110 % of the target, none at 50 % or less and at 150 % or more. Small, since calories and saturated fat already cover most of it.
- **Saturated fat, 10.** Full up to 10 % of energy ([WHO](https://www.who.int/news-room/fact-sheets/detail/healthy-diet)), none from 16 %; weight and zero standard from HEI-2020.
- **Fibre, 20.** Full at 14 g per 1,000 kcal of the target. It is the only trace of fruit, vegetables and whole grains in the data, which HEI-2020 gives 30 points.
- **Added sugar, 10.** Full up to 10 % of energy (WHO), none from 26 %; weight and zero standard from HEI-2020.
- **Salt, 10.** Full up to 5 g (WHO), none from 10 g, which on 2,000 kcal is the HEI-2020 zero standard for sodium.
- **Vitamins and minerals, 10.** The [mean adequacy ratio](https://www.anh-academy.org/data4diets/indicator/mean-adequacy-ratio-mar): each nutrient is capped at its norm, so a surplus of one does not hide a lack of another.

Rules that keep the number honest:

- Fibre, vitamins and minerals are counted per calorie target once more than 110 % of it is eaten, so eating more never raises the score (HEI judges intake per 1,000 kcal for the same reason).
- A nutrient counts as known when the composition of at least 60 % of the calories is known; the rest is assumed to have the same density. Vitamins and minerals need at least ten known nutrients.
- A part without data is not scored as zero: it is left out and the other maxima are scaled to 100. If the parts left are worth less than 70 points, there is no score and `score_note` says what is missing.
- A day is scored only after it is over and only if at least half of the calorie target was recorded. A period is scored on the average of such days and needs at least three of them.

`score_word` reads the number with the [HEI grade bands](https://epi.grants.cancer.gov/hei/interpret-visualize-hei-scores.html) (90, 80, 70, 60). `score_parts` lists `key`, `title`, `points`, `max`, `fact`, `target`, `unit` and `note`, the note saying in words what was taken off. A single meal or dish has no such score, because a daily target means nothing for it; `nutrient_density` of a dish (nutrients per 100 kcal, after NRF9.3, unbounded) only orders the dish list.

## Structure

```
task-planner/
├── backend/            Go service: REST, MCP, occurrence generator, outbox relay
│   ├── cmd/tasks/      entry point
│   ├── internal/       config, handler, service, repository, models, kafka, syncer, wellness (sport, nutrition, body, goals)
│   ├── migrations/     SQL migrations (golang-migrate, embedded)
│   ├── device/         the service on SQLite inside an app, with the exchange
│   ├── mobile/         gomobile package: device for the phone
│   └── Dockerfile      multi-stage build
├── desktop/            Wails v2 client
│   ├── frontend/       React, TypeScript, Tailwind UI: calendar, tasks, sport, nutrition, goals, topics, statistics, app modes
│   ├── app.go          bindings, closing and the second launch
│   └── lifecycle.go    launch arguments and the saved mode
├── android/            Kotlin wrapper: WebView, foreground service, self-restore, permission checks
├── backend/tools/foods/ builds the embedded food table from the USDA files
├── uitest/             Playwright tests of the UI on a desktop and a phone screen
├── deploy/             Android build script
└── docker-compose.yml  PostgreSQL 16 (port 5433) and the backend (port 8081)
```

## Getting started

Backend in Docker (the external network `ecosystem` is created once):

```powershell
wsl -d Ubuntu-22.04 -- docker network create ecosystem
wsl -d Ubuntu-22.04 -- docker compose up -d --build
```

PostgreSQL listens on `localhost:5433`, the backend on `http://localhost:8081`. Kafka is optional: events wait in the outbox until a broker appears.

Backend without Docker:

```powershell
wsl -d Ubuntu-22.04 -- docker compose up -d postgres
cd backend
go run ./cmd/tasks
```

Desktop client:

```powershell
cd desktop
wails build
```

The result is `build\bin\tasks-desktop.exe`. The app carries the backend inside: its data is in `%APPDATA%\tasks-desktop\tasks.db`, REST and MCP listen on `127.0.0.1:18081`, so every action is instant with any connection. With `TASKS_SYNC_URL` and `TASKS_SYNC_TOKEN` in `.env` next to the executable it exchanges changes with the server every 20 seconds and right after each change, exactly like the phone. `--login` is the startup entry, `--keep-alive` starts the app hidden when it is not running and respects a full exit, `--exit` ends a running app. The mode is kept in `%APPDATA%\tasks-desktop`.

Android app (the toolchain lives in `%USERPROFILE%\android-tools`, nothing is installed system-wide):

```powershell
deploy\build-android.ps1
```

The script builds the UI, binds the Go package into `tasks.aar` and assembles a signed APK. The address and the token of the server are taken from `android/sync.properties` (`url=`, `token=`, not in git) and can be changed in the app.

## Configuration

`.env` in `backend/` or in the repository root; environment variables take precedence.

| Variable | Default | Meaning |
|---|---|---|
| TASKS_HTTP_HOST | — | address to listen on; empty — every interface |
| TASKS_HTTP_PORT | 8081 | port of REST and MCP |
| TASKS_DB_HOST / PORT / USER / PASSWORD / NAME | localhost / 5433 / tasks / tasks / tasks | PostgreSQL |
| TASKS_DB_DRIVER | postgres | `postgres` or `sqlite` |
| TASKS_DB_PATH | tasks.db | SQLite file |
| TASKS_KAFKA_BROKERS | localhost:9094 | comma-separated brokers |
| TASKS_KAFKA_TOPIC | tasks.events | CloudEvents topic |
| TASKS_TIMEZONE | Europe/Moscow | time zone of the user; the desktop and the phone use the zone of the device |
| TASKS_WINDOW_DAYS | 60 | days of occurrences generated ahead |
| TASKS_OUTBOX_INTERVAL_SECONDS | 5 | period of the outbox relay |
| TASKS_SYNC_URL | empty | server to sync with, empty means no sync |
| TASKS_SYNC_TOKEN | empty | bearer token of `/api/v1/sync` |
| TASKS_SYNC_INTERVAL_SECONDS | 60 | period of the sync |

`TASKS_API_URL` turns the desktop app into a thin client of the given backend: it opens no database of its own.

## API

REST `/api/v1` (snake_case JSON, errors as `{"error":{"code","message"}}`): CRUD of `/topics` and `/tasks`; `GET /occurrences?from&to&status&task_id`; `POST /occurrences/{id}/complete|skip`; `POST /tasks/{id}/reschedule-missed`; `GET /plans/{date}`; `PUT /plans/{date}/items`; `POST /plans/{date}/commit`; `GET /calendar.ics`; `GET /healthz`.

Sport, nutrition, body and goals are records with a kind, a date and a JSON body: `/records/{program|exercise|workout|meal|dish|body|goal|profile}` (list with `from`, `to`, `limit`; create, read, replace, delete). Summaries: `GET /sport/summary`, `/sport/exercises`, `/sport/types`, `POST /sport/measured` for a workout from a band, `GET /nutrition/overview?from&to` (`score`, `score_word`, `score_parts` and `score_note` for the period and for every day), `/nutrition/dishes?order=`, `/nutrition/catalog`, `/nutrition/foods?q=` (6800 foods by English or Russian name), `POST /nutrition/meals/{id}/verdict` with `lower`, `higher` or `right` for portions estimated by eye (the server publishes `meal.verdict`, the bot recounts the meal and learns from it), `GET /body`, `GET /goals`, `GET /days?from&to` for the calendar, `GET /features` and `PUT /features/{key}` for the checkboxes.

Sync: `GET /api/v1/sync/changes?since=` returns the rows that arrived at the server after the cursor (`received_at`, set by a trigger on every write, so a change made offline hours ago still reaches the other devices), `POST /api/v1/sync/changes` takes the rows of a device. After an update that changed the local schema the app takes everything from the server once more, because its previous version skipped the rows it did not know. The latest `updated_at` wins and deletions travel as tombstones. `missed` is set automatically, so it never replaces a completed, skipped or moved occurrence, and a completion made offline replaces it. A device that is connected for the first time reads the server before it sends its own rows. While a server is set, a device leaves generating and closing of occurrences to it. What was created, completed, skipped, moved or deleted on a device goes to the event outbox when it arrives, so subscribers see the same events as for a change made on the server. `GET /api/v1/link` on a device tells when the last exchange was and what prevents the next one.

## MCP

Streamable HTTP at `/mcp`: `list_tasks`, `create_task` (flat recurrence fields, `effort_minutes`, `requires_pomodoro`, `topic`, `parent_topic`, `activity_kind`, `confirm_start`, `measured_by`), `complete_occurrence`, `skip_occurrence`, `list_due`, `get_day_plan`, `commit_day_plan`, `reschedule_missed`, `create_topic`, `list_topics`.

More about the service is in [backend/README.md](backend/README.md).

## Tests

```powershell
cd backend
go test ./...
cd ..\desktop
go test .
cd frontend; npm run build
cd ..\..\uitest
npx playwright test
```

Covered: all kinds of recurrence, moving missed occurrences, the day plan, the outbox relay with a mock producer, REST handlers, the phone package with a real sync server, launch arguments and the saved mode of the desktop app. The UI tests run the built frontend against the service on an empty SQLite database, on a laptop and on a phone screen.
