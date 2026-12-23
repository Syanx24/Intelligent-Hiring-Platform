import "dotenv/config";
import mongoose from "mongoose";
import { app } from "./expressApp.js";
import { validateRuntime } from "./config/runtime.js";
import Application from "./models/Application.js";
import Candidate from "./models/Candidate.js";
import Recruiter from "./models/Recruiter.js";
import { isCloudinaryConfigured } from "./config/cloudinary.js";

const port = Number(process.env.PORT) || 5000;
try {
  validateRuntime();
  if (!isCloudinaryConfigured()) console.warn("Cloudinary unavailable. File uploads disabled.");
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  await Promise.all([Application.init(), Candidate.init(), Recruiter.init()]);
  const server = app.listen(port, () => {
    console.log(`Hiring API listening on http://localhost:${port}`);
  });

  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.error(`Port ${port} is already in use. Please terminate existing node processes or check for another running instance.`);
    } else {
      console.error("Server error:", err);
    }
    process.exit(1);
  });

  const gracefulShutdown = () => {
    server.close(() => {
      mongoose.connection.close(false).finally(() => {
        process.exit(0);
      });
    });
  };

  process.on("SIGINT", gracefulShutdown);
  process.on("SIGTERM", gracefulShutdown);
} catch (error) {
  console.error("API startup failed:", error.name === "Error" ? error.message : error.name);
  process.exit(1);
}
