import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import helmet from "helmet";
import cors from "cors";
import morgan from "morgan";
import net from "net";
import { connectDB } from "./db";
import { seedDatabase } from "./seeder";
import { apiRouter } from "./routes";

function findAvailablePort(startPort: number): Promise<number> {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.listen(startPort, "0.0.0.0", () => {
      server.once("close", () => {
        resolve(startPort);
      });
      server.close();
    });
    server.on("error", () => {
      resolve(findAvailablePort(startPort + 1));
    });
  });
}

async function startServer() {
  await connectDB();
  await seedDatabase();

  const app = express();
  
  const defaultPort = process.env.PORT ? parseInt(process.env.PORT, 10) : 5000;
  const PORT = await findAvailablePort(defaultPort);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com"],
          imgSrc: ["'self'", "data:", "https://*"],
          connectSrc: ["'self'", "wss://*", "ws://*"],
        },
      },
      crossOriginOpenerPolicy: false,
      crossOriginResourcePolicy: false,
    })
  );

  app.use(cors());
  app.use(morgan("dev"));
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Static uploads directory relative to server root
  const uploadsDir = path.join(process.cwd(), "uploads");
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  app.use("/uploads", express.static(uploadsDir));

  // Mount central full-stack API routes
  app.use("/api", apiRouter);

  // Global error handler middleware
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error("Global Error Handler caught:", err);
    if (err.name === "CastError") {
      return res.status(400).json({ message: `Invalid resource ID format: ${err.value}` });
    }
    if (err.name === "ValidationError") {
      return res.status(400).json({ message: err.message });
    }
    res.status(err.status || 500).json({ message: err.message || "An unexpected error occurred." });
  });

  // Production fallback serving compiled client assets
  if (process.env.NODE_ENV === "production") {
    console.log("Starting server in production mode serving static client assets...");
    const distPath = path.join(process.cwd(), "../client/dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    } else {
      console.warn("Production build directory not found. Ensure 'npm run build' has been completed in client directory.");
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`====================================================`);
    console.log(`AssetFlow Enterprise API Server Online`);
    console.log(`Server URL: http://localhost:${PORT}`);
    console.log(`====================================================`);
  });
}

startServer().catch((err) => {
  console.error("Critical: Failed to boot server:", err);
});
