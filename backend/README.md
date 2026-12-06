# Backend

Public Flask API for the `events`, `registrations`, and `users` Supabase tables.
Endpoints are implemented from `screenshot/api.jpeg` and `screenshot/database.jpeg`.

## API

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/api/events` | List events. |
| GET | `/api/events/<id>` | Get an event or return 404. |
| POST | `/api/registrations` | Create a registration; returns 201, or 409 if duplicate/full. JSON body: `{"user_id":"<uuid>","event_id":"<uuid>"}`. |
| GET | `/api/me/registrations?user_id=<uuid>` | List registrations for the supplied user id. |
| GET | `/api/events/<id>/registrations` | List registrations for an event. |
| GET | `/health` | Render health check. |

All API responses are JSON. CORS allows any origin. No route authenticates a
caller or checks ownership: `user_id` is caller supplied, and event attendee
records are public. CORS only controls browser access; it does not prevent
non-browser clients from calling these routes. Supabase Row Level Security and
grants must allow the required `anon` operations for these endpoints to work.

## Deploy to Render

The repository includes a root-level `render.yaml` Blueprint. In Render, create
a Blueprint Instance for this repository and provide these service environment
variables when prompted:

- `SUPABASE_URL`: your Supabase project URL
- `SUPABASE_PUBLISHABLE_KEY`: the project's publishable key

The service installs `requirements.txt`, starts with Gunicorn, and uses `/health`
for its HTTP health check. Supply `SUPABASE_URL` and
`SUPABASE_PUBLISHABLE_KEY` in Render. Configure Supabase grants and RLS policies
for anonymous reads and registration inserts, or database requests will fail.

## Run locally

Copy `.env.example` to `.env`, fill in the Supabase values, then run:

```sh
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
python app.py
```

The local server listens on port 5000 by default. Set `PORT` to override it.
