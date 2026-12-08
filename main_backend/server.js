
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { connectDB } = require("./config/db");
require("./config/firebase");

const authRoutes = require("./routes/auth.routes");
const userRoutes = require("./routes/user.routes");
const feedRoutes = require("./routes/feed.routes");
const adminRoutes = require("./routes/admin.routes");
const marketingRoutes = require("./routes/marketing.routes");
const interactionRoutes = require("./routes/interaction.routes");

const http = require("http");
const { Server } = require("socket.io");

const app = express();
const PORT = process.env.PORT || 5000;

// Read allowed frontend URLs from .env
const allowedOrigins = (process.env.FRONTEND_URLS || "")
  .split(",")
  .map(url => url.trim().replace(/\/$/, ""))
  .filter(Boolean);

// API health check
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "News Infoza Backend is running successfully",
    status: "OK"
  });
});

// HTTP server
const server = http.createServer(app);

// Socket.io configuration
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"]
  }
});

app.set("io", io);

io.on("connection", (socket) => {
  console.log("⚡ Client connected:", socket.id);

  socket.on("disconnect", () => {
    console.log("⚡ Client disconnected:", socket.id);
  });
});

// Express CORS configuration
const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin.replace(/\/$/, ""))) {
      return callback(null, true);
    }

    return callback(new Error("Not allowed by CORS: " + origin));
  },
  optionsSuccessStatus: 200,
};

app.use(cors(corsOptions));
app.use(express.json());

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes);
app.use("/api", feedRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/interactions", interactionRoutes);
app.use("/api", marketingRoutes);

// Start server
const startServer = async () => {
  try {
    await connectDB();

    server.listen(PORT, "0.0.0.0", () => {
      console.log(`🚀 Main Backend running on port ${PORT}`);
      console.log("Allowed frontend origins:", allowedOrigins);
    });
  } catch (error) {
    console.error("Backend startup failed:", error);
    process.exit(1);
  }
};

startServer();

module.exports = app;
