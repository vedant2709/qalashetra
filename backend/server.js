import "dotenv/config";
import { captureError } from "./src/config/sentry.js"; // init Sentry early (no-op without DSN)
import mongoose from "mongoose";
import app from "./src/app.js";
import connectDB from "./src/config/db.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    await connectDB();                 // 1. connect to MongoDB FIRST
    const server = app.listen(PORT, () => {   // 2. only then accept requests
        console.log(`🚀 Server running on http://localhost:${PORT}`);
    });

    // --- Graceful shutdown: stop taking traffic, close DB, then exit ---
    const shutdown = (signal) => {
        console.log(`\n${signal} received — shutting down gracefully...`);
        server.close(async () => {
            await mongoose.connection.close();
            console.log("✅ Closed HTTP server and DB connection");
            process.exit(0);
        });
        // Don't hang forever if something refuses to close
        setTimeout(() => {
            console.error("⚠️ Forced shutdown (timeout)");
            process.exit(1);
        }, 10000).unref();
    };

    process.on("SIGTERM", () => shutdown("SIGTERM")); // e.g. container stop / deploy
    process.on("SIGINT", () => shutdown("SIGINT"));   // Ctrl+C

    // --- Last-resort safety nets: log, then exit so we don't run broken ---
    process.on("unhandledRejection", (reason) => {
        console.error("❌ Unhandled Promise Rejection:", reason);
        captureError(reason instanceof Error ? reason : new Error(String(reason)));
        server.close(() => process.exit(1));
    });
    process.on("uncaughtException", (err) => {
        console.error("❌ Uncaught Exception:", err);
        captureError(err);
        process.exit(1); // state is unknown — safest to restart
    });
};

startServer();
