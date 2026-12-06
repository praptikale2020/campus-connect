import os
from html import escape
from uuid import UUID

from flask import Flask, jsonify, request
from supabase import create_client, Client
from postgrest import APIError
from dotenv import load_dotenv

# Loads backend/.env for local development. Render injects environment variables
# through the service settings.
load_dotenv()

app = Flask(__name__)


def create_supabase_client() -> Client:
    """Create the Supabase client, failing early with a useful config error."""
    required = ("SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")
    missing = [name for name in required if not os.environ.get(name)]
    if missing:
        raise RuntimeError(
            "Missing required environment variable(s): " + ", ".join(missing)
        )
    return create_client(
        os.environ["SUPABASE_URL"],
        os.environ["SUPABASE_PUBLISHABLE_KEY"],
    )


supabase: Client = create_supabase_client()

# This backend is intentionally public, as requested. Wildcard CORS allows
# browser clients on any origin to call the API; it is not an access control.
@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    response.headers["Access-Control-Max-Age"] = "86400"
    return response


def valid_uuid(value):
    try:
        return str(UUID(str(value)))
    except (TypeError, ValueError, AttributeError):
        return None


def database_error(error):
    """Return a stable JSON error without exposing database details."""
    app.logger.exception("Supabase API request failed")
    if getattr(error, "code", None) == "23505":
        return jsonify(error="Registration already exists."), 409
    return jsonify(error="Database request failed."), 503


@app.get("/health")
def health():
    """Lightweight process health check for Render."""
    return jsonify(status="ok"), 200


@app.get("/api/events")
def list_events():
    try:
        response = (
            supabase.table("events")
            .select("id, organizer_id, title, capacity, status")
            .execute()
        )
    except APIError as error:
        return database_error(error)
    return jsonify(response.data), 200


@app.get("/api/events/<event_id>")
def get_event(event_id):
    event_id = valid_uuid(event_id)
    if event_id is None:
        return jsonify(error="event id must be a valid UUID."), 400
    try:
        response = (
            supabase.table("events")
            .select("id, organizer_id, title, capacity, status")
            .eq("id", event_id)
            .limit(1)
            .execute()
        )
    except APIError as error:
        return database_error(error)
    if not response.data:
        return jsonify(error="Event not found."), 404
    return jsonify(response.data[0]), 200


@app.post("/api/registrations")
def create_registration():
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return jsonify(error="Request body must be a JSON object."), 400

    user_id = valid_uuid(body.get("user_id"))
    event_id = valid_uuid(body.get("event_id"))
    if user_id is None or event_id is None:
        return jsonify(error="user_id and event_id must be valid UUIDs."), 400

    try:
        event_response = (
            supabase.table("events")
            .select("id, capacity")
            .eq("id", event_id)
            .limit(1)
            .execute()
        )
        if not event_response.data:
            return jsonify(error="Event not found."), 404

        existing = (
            supabase.table("registrations")
            .select("id")
            .eq("user_id", user_id)
            .eq("event_id", event_id)
            .limit(1)
            .execute()
        )
        if existing.data:
            return jsonify(error="User is already registered for this event."), 409

        capacity = event_response.data[0].get("capacity")
        if capacity is not None:
            registration_count = (
                supabase.table("registrations")
                .select("id", count="exact")
                .eq("event_id", event_id)
                .execute()
            )
            if (registration_count.count or 0) >= capacity:
                return jsonify(error="Event is at capacity."), 409

        inserted = (
            supabase.table("registrations")
            .insert({"user_id": user_id, "event_id": event_id})
            .execute()
        )
    except APIError as error:
        return database_error(error)

    registration = inserted.data[0] if inserted.data else {
        "user_id": user_id,
        "event_id": event_id,
    }
    return jsonify(registration), 201


@app.get("/api/me/registrations")
def list_user_registrations():
    # There is no authentication, so user_id is caller supplied and unverified.
    user_id = valid_uuid(request.args.get("user_id"))
    if user_id is None:
        return jsonify(error="A valid user_id query parameter is required."), 400
    try:
        response = (
            supabase.table("registrations")
            .select("id, user_id, event_id, created_at")
            .eq("user_id", user_id)
            .execute()
        )
    except APIError as error:
        return database_error(error)
    return jsonify(response.data), 200


@app.get("/api/events/<event_id>/registrations")
def list_event_registrations(event_id):
    # Public because authorization is intentionally disabled. This returns
    # registration records, including user_id values, to any caller.
    event_id = valid_uuid(event_id)
    if event_id is None:
        return jsonify(error="event id must be a valid UUID."), 400
    try:
        event_response = (
            supabase.table("events")
            .select("id")
            .eq("id", event_id)
            .limit(1)
            .execute()
        )
        if not event_response.data:
            return jsonify(error="Event not found."), 404
        response = (
            supabase.table("registrations")
            .select("id, user_id, event_id, created_at")
            .eq("event_id", event_id)
            .execute()
        )
    except APIError as error:
        return database_error(error)
    return jsonify(response.data), 200


@app.get("/")
def index():
    try:
        response = supabase.table("users").select("email").execute()
    except APIError:
        app.logger.exception("Supabase request failed while loading users")
        return "Unable to load users right now.", 503

    users = response.data

    html = "<h1>Users</h1><ul>"
    for user in users:
        html += f'<li>{escape(str(user.get("email", "")))}</li>'
    html += "</ul>"

    return html


if __name__ == '__main__':
    # Local development only. Production is served by Gunicorn via Render.
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", "5000")), debug=False)
