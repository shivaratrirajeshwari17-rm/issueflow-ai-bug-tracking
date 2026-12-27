const DEVELOPMENT_SECRETS = {
  accessSecret: "development-access-secret-change-me",
  refreshSecret: "development-refresh-secret-change-me",
  internalApiKey: "dev-internal-key"
};

function assertProductionSecrets(config) {
  if (config.nodeEnv !== "production") return;

  const secrets = [
    ["JWT_ACCESS_SECRET", config.accessSecret, DEVELOPMENT_SECRETS.accessSecret],
    ["JWT_REFRESH_SECRET", config.refreshSecret, DEVELOPMENT_SECRETS.refreshSecret],
    ["INTERNAL_API_KEY", config.internalApiKey, DEVELOPMENT_SECRETS.internalApiKey]
  ];
  const invalid = secrets.filter(([, value, developmentValue]) =>
    value === developmentValue || value.length < 32
  );
  const repeated = new Set(secrets.map(([, value]) => value)).size !== secrets.length;

  if (invalid.length || repeated) {
    const names = invalid.map(([name]) => name);
    if (repeated) names.push("JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, and INTERNAL_API_KEY");
    throw new Error(
      `Production requires distinct secrets of at least 32 characters. ` +
      `Configure secure values for: ${[...new Set(names)].join("; ")}.`
    );
  }
}

export function createEnvironment(source = process.env) {
  const config = {
    port: Number(source.PORT || 4000),
    mongoUri: source.MONGODB_URI || "mongodb://127.0.0.1:27017/issueflow",
    accessSecret: source.JWT_ACCESS_SECRET || DEVELOPMENT_SECRETS.accessSecret,
    refreshSecret: source.JWT_REFRESH_SECRET || DEVELOPMENT_SECRETS.refreshSecret,
    clientOrigin: source.CLIENT_ORIGIN || "http://127.0.0.1:5173",
    aiServiceUrl: source.AI_SERVICE_URL || "http://127.0.0.1:8000",
    internalApiKey: source.INTERNAL_API_KEY || DEVELOPMENT_SECRETS.internalApiKey,
    nodeEnv: source.NODE_ENV || "development"
  };
  assertProductionSecrets(config);
  return config;
}

export const env = createEnvironment();
