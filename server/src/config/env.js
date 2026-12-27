export const env = {
  port: Number(process.env.PORT || 4000),
  mongoUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/issueflow",
  accessSecret: process.env.JWT_ACCESS_SECRET || "development-access-secret-change-me",
  refreshSecret: process.env.JWT_REFRESH_SECRET || "development-refresh-secret-change-me",
  clientOrigin: process.env.CLIENT_ORIGIN || "http://127.0.0.1:5173",
  nodeEnv: process.env.NODE_ENV || "development"
};
