# tasks desktop — Windows client of the task planner

Desktop client for Windows 10/11 built with Wails v2 (WebView2), React 18, TypeScript and Tailwind CSS. The backend runs inside the app on a local SQLite database (`127.0.0.1:18081`, REST and MCP) and exchanges changes with the server, so the app works the same with a bad connection or without any. Gopher blue palette (`#00ADD8`).

## Features

- **Calendar**: month, week and day views with navigation and "Today". The day view is a vertical scale 06:00–24:00: anchored tasks are placed by `start_time_minutes` with a height by duration, flexible ones are listed on top, and a line marks the current time.
- Marks right on the calendar: ✓ done, ✕ deliberately skipped; missed and overdue pending occurrences are highlighted in red; "Reschedule missed" shifts the chains of all overdue tasks (reschedule-missed for each).
- **Tasks**: a multi-level topic tree (parent_id) with tasks inside and a "No topic" group; a form with every recurrence kind — once, daily, weekdays, weekends, days of week, every N days or weeks, monthly (with a day of month), spaced repetition with four planner presets (basic, Ebbinghaus, intensive, Anki) or custom intervals; topic, priority 0–9, deadline (for once), all day. A task has either a fixed time of a continuous event with a duration or an effort in `effort_minutes` (shown in pomodoros in the form and the list), and the "Pomodoros" flag (`requires_pomodoro`). The form also sets how the time counts (useful, needed but not work, rest), whether the bot asks if a fixed-time event has started, and whether its real time comes from band workouts.
- **Topics**: a reference list with descriptions, archiving and deletion.
- **Exchange with the server**: Settings show when the last exchange was and what prevents the next one; until the first exchange every screen says that the data is still being loaded.

## Structure

```
main.go               Wails window, embedded frontend/dist
app.go                bindings of the window: address of the core, lifecycle
core.go               the backend inside the app: local database, exchange with the server
wails.json            Wails CLI config and version info
frontend/
├── src/App.tsx       layout: sidebar, views, backend availability indicator
├── src/api.ts        REST client (fetch, ApiError)
├── src/types.ts      data model types
├── src/lib/          dates (ISO dates, month grid), recurrence (labels, SR presets)
└── src/components/   CalendarView (month, week, day), TaskForm, TasksView,
                      TopicsView, OccurrenceChip
```

## Getting started

```powershell
& "$env:USERPROFILE\go\bin\wails.exe" dev     # hot reload
& "$env:USERPROFILE\go\bin\wails.exe" build   # build → build\bin\tasks-desktop.exe
```

Without the Wails CLI: `go install github.com/wailsapp/wails/v2/cmd/wails@latest`.

Frontend only, in a browser without WebView2:

```powershell
cd frontend
npm install
npm run dev
```

Install as a Windows app with `infra/windows/install-desktop-apps.ps1` from the ecosystem meta repository: it copies the exe to `%LOCALAPPDATA%\Programs\Activization\tasks-desktop` and adds a Start menu shortcut, an entry in Installed apps and a startup entry. Rerun it after every build to update; `-Uninstall` removes everything.

## Configuration

`.env` next to the executable (see `.env.example`):

- `TASKS_SYNC_URL`, `TASKS_SYNC_TOKEN` — the server to exchange with; without them the app keeps everything on this computer.
- `TASKS_API_URL` — address of another backend; with it the app opens no database of its own and works as a thin client.

The data and the log are in `%APPDATA%\tasks-desktop` (`tasks.db`, `tasks.log`).
