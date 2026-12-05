# HelpingHands Server

Express and MongoDB API for the HelpingHands social events platform.

**Live API:** https://event-platform-server-sqdz.onrender.com

## Routes

- `GET /events` returns upcoming events (optional `?limit=6`)
- `GET /events/:id` returns one event
- `POST /events` creates an event (future dates only)
- `PUT /events/:id` updates an event (owner only)
- `DELETE /events/:id` deletes an event (owner only)
- `GET /my-events?email=` returns the events created by one user
- `POST /joins` joins an event (no double joins)
- `GET /joins?email=` returns the events joined by one user, sorted by date