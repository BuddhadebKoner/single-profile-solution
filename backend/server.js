import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./src/config/env.config.js";
import mongoose from "mongoose";
import { connectDB } from "./src/utils/database.util.js";
import routes from "./src/routes/index.routes.js";
import { closeJobFinderQueue } from "./src/jobs/job-finder/job-finder.queue.js";

const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (env.nodeEnv !== "production") return callback(null, true);
      if (env.corsOrigins.includes(origin)) return callback(null, true);
      return callback(new Error("origin not allowed by CORS"));
    },
  })
);
app.use(express.json({ limit: "100kb" }));

if (env.nodeEnv === "development") {
  const { default: morgan } = await import("morgan");
  app.use(morgan("dev"));
}

app.use("/", routes);

app.use((_req, res) => {
  res
    .status(404)
    .json({ message: "route not found", errors: ["route not found"] });
});

app.use((err, _req, res, _next) => {
  if (err.message === "origin not allowed by CORS") {
    return res
      .status(403)
      .json({ message: "origin not allowed", errors: ["origin not allowed"] });
  }
  console.error("Unhandled server error");
  res.status(500).json({
    message: "internal server error",
    errors: ["internal server error"],
  });
});

await connectDB();

const server = app.listen(env.port, () => {
  console.log("Server running on port " + env.port);
});

function shutdown(signal) {
  console.log(signal + " received, shutting down");
  server.close(async () => {
    try {
      await closeJobFinderQueue();
      await mongoose.disconnect();
      process.exitCode = 0;
    } catch (error) {
      console.error("API shutdown failed:", error.message);
      process.exitCode = 1;
    }
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
