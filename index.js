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

app.get("/", (req, res) => {
  res.send("Event Platform Server is running");
});

app.post("/events", async (req, res) => {
  const event = req.body;
  event.createdAt = new Date();
  const result = await eventsCollection.insertOne(event);
  res.send(result);
});

app.get("/events", async (req, res) => {
  const today = new Date().toISOString().split("T")[0];
  const limit = parseInt(req.query.limit) || 0;

  const events = await eventsCollection
    .find({ eventDate: { $gte: today } })
    .sort({ eventDate: 1 })
    .limit(limit)
    .toArray();

  res.send(events);
});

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

app.post("/joins", async (req, res) => {
  const { eventId, userEmail, userName } = req.body;

  if (!ObjectId.isValid(eventId) || !userEmail) {
    return res
      .status(400)
      .send({ message: "Event id and user email are required" });
  }

  const event = await eventsCollection.findOne({ _id: new ObjectId(eventId) });

  if (!event) {
    return res.status(404).send({ message: "Event not found" });
  }

  const alreadyJoined = await joinsCollection.findOne({ eventId, userEmail });

  if (alreadyJoined) {
    return res
      .status(409)
      .send({ message: "You have already joined this event" });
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

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});