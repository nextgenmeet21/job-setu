import express from "express";
import helmet from "helmet";
import cors from "cors";
import "dotenv/config";

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Job Setu API is running",
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Job Setu API running on port ${PORT}`);
});
