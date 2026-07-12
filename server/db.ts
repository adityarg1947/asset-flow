import "dotenv/config";
import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  const errMsg = `
========================================================================
CRITICAL CONFIGURATION ERROR: MONGODB_URI is not defined!
To run this application, you must configure a MongoDB Atlas connection string.

Please create a '.env' file in the project root directory and add:
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/assetflow?retryWrites=true&w=majority

Replace <username>, <password> and <cluster> with your MongoDB Atlas credentials.
========================================================================
`;
  console.error(errMsg);
  process.exit(1);
}

// Configure Mongoose options
const options = {
  maxPoolSize: 50, // Connection pooling size
  minPoolSize: 5,
  socketTimeoutMS: 45000,
  serverSelectionTimeoutMS: 5000,
};

export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  console.log("Initializing database connection pool...");

  mongoose.connection.on("connected", () => {
    console.log("Mongoose connected successfully to MongoDB Atlas.");
  });

  mongoose.connection.on("error", (err) => {
    console.error("Mongoose connection error:", err);
  });

  mongoose.connection.on("disconnected", () => {
    console.warn("Mongoose disconnected from MongoDB. Attempting reconnection...");
  });

  try {
    await mongoose.connect(MONGODB_URI, options);
  } catch (err) {
    console.error("Failed to connect to MongoDB on startup:", err);
    throw err;
  }

  return mongoose.connection;
}

// Graceful shutdown support
export async function closeDB() {
  if (mongoose.connection.readyState !== 0) {
    console.log("Closing MongoDB connection pool...");
    await mongoose.connection.close();
    console.log("MongoDB connection closed.");
  }
}

// Handle termination signals
process.on("SIGINT", async () => {
  await closeDB();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await closeDB();
  process.exit(0);
});
