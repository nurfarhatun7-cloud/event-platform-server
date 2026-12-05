const express = require("express");
const cors = require("cors");
require("dotenv").config();
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const client = new MongoClient(process.env.MONGODB_URI, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

const db = client.db("event-platform");
const eventsCollection = db.collection("events");
const joinsCollection = db.collection("joins");

async function run() {
  try {
    await client.connect();
    await client.db("admin").command({ ping: 1 });
    console.log("Connected to MongoDB successfully");
  } catch (error) {
    console.log("MongoDB connection failed:", error.message);
  }
}
run();

const todayString = () => new Date().toISOString().split("T")[0];

app.get("/", (req, res) => {
  res.send("Event Platform Server is running");
});

// Create an event
app.post("/events", async (req, res) => {
  const { title, description, eventType, thumbnail, location, eventDate, userEmail } = req.body;

  if (!title || !description || !eventType || !thumbnail || !location || !eventDate || !userEmail) {
    return res.status(400).send({ message: "All fields are required" });
  }

  if (eventDate <= todayString()) {
    return res.status(400).send({ message: "Event date must be in the future" });
  }

  const event = {
    title,
    description,
    eventType,
    thumbnail,
    location,
    eventDate,
    userEmail,
    createdAt: new Date(),
  };

  const result = await eventsCollection.insertOne(event);
  res.send(result);
});

// Upcoming events (optional ?limit=6)
app.get("/events", async (req, res) => {
  const limit = parseInt(req.query.limit) || 0;

  const events = await eventsCollection
    .find({ eventDate: { $gte: todayString() } })
    .sort({ eventDate: 1 })
    .limit(limit)
    .toArray();

  res.send(events);
});

// Events created by one user (Manage Events page)
app.get("/my-events", async (req, res) => {
  const email = req.query.email;

  if (!email) {
    return res.status(400).send({ message: "Email is required" });
  }

  const events = await eventsCollection
    .find({ userEmail: email })
    .sort({ eventDate: 1 })
    .toArray();

  res.send(events);
});

// One event by id
app.get("/events/:id", async (req, res) => {
  const id = req.params.id;

  if (!ObjectId.isValid(id)) {
    return res.status(400).send({ message: "Invalid event id" });
  }

  const event = await eventsCollection.findOne({ _id: new ObjectId(id) });

  if (!event) {
    return res.status(404).send({ message: "Event not found" });
  }

  res.send(event);
});

// Update an event (only the owner)
app.put("/events/:id", async (req, res) => {
  const id = req.params.id;
  const { title, description, eventType, thumbnail, location, eventDate, userEmail } = req.body;

  if (!ObjectId.isValid(id)) {
    return res.status(400).send({ message: "Invalid event id" });
  }

  if (!title || !description || !eventType || !thumbnail || !location || !eventDate || !userEmail) {
    return res.status(400).send({ message: "All fields are required" });
  }

  if (eventDate <= todayString()) {
    return res.status(400).send({ message: "Event date must be in the future" });
  }

  const result = await eventsCollection.updateOne(
    { _id: new ObjectId(id), userEmail },
    { $set: { title, description, eventType, thumbnail, location, eventDate } }
  );

  if (result.matchedCount === 0) {
    return res.status(403).send({ message: "You can only update your own events" });
  }

  res.send(result);
});

// Delete an event (only the owner)
app.delete("/events/:id", async (req, res) => {
  const id = req.params.id;
  const email = req.query.email;

  if (!ObjectId.isValid(id)) {
    return res.status(400).send({ message: "Invalid event id" });
  }

  const result = await eventsCollection.deleteOne({
    _id: new ObjectId(id),
    userEmail: email,
  });

  if (result.deletedCount === 0) {
    return res.status(403).send({ message: "You can only delete your own events" });
  }

  await joinsCollection.deleteMany({ eventId: id });
  res.send(result);
});

// Join an event
app.post("/joins", async (req, res) => {
  const { eventId, userEmail, userName } = req.body;

  if (!ObjectId.isValid(eventId) || !userEmail) {
    return res.status(400).send({ message: "Event id and user email are required" });
  }

  const event = await eventsCollection.findOne({ _id: new ObjectId(eventId) });

  if (!event) {
    return res.status(404).send({ message: "Event not found" });
  }

  if (event.eventDate < todayString()) {
    return res.status(400).send({ message: "This event has already passed" });
  }

  const alreadyJoined = await joinsCollection.findOne({ eventId, userEmail });

  if (alreadyJoined) {
    return res.status(409).send({ message: "You have already joined this event" });
  }

  const joinData = {
    eventId,
    userEmail,
    userName,
    title: event.title,
    thumbnail: event.thumbnail,
    location: event.location,
    eventType: event.eventType,
    eventDate: event.eventDate,
    joinedAt: new Date(),
  };

  const result = await joinsCollection.insertOne(joinData);
  res.send(result);
});

// Events joined by one user, sorted by date
app.get("/joins", async (req, res) => {
  const email = req.query.email;

  if (!email) {
    return res.status(400).send({ message: "Email is required" });
  }

  const joins = await joinsCollection
    .find({ userEmail: email })
    .sort({ eventDate: 1 })
    .toArray();

  res.send(joins);
});

// Unknown routes
app.use((req, res) => {
  res.status(404).send({ message: "Route not found" });
});

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});