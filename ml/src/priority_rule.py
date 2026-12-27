from enum import Enum


def predict_priority(severity, environment=None, affected_users="unknown", reproducibility="unknown"):
    environment = environment or {}
    affected_users = str(affected_users).lower()
    reproducibility = str(reproducibility).lower()
    if severity == "critical" and (affected_users in {"many", "all"} or environment.get("production")):
        return "P0"
    if severity == "critical":
        return "P1"
    if severity == "major" and (affected_users in {"many", "all"} or reproducibility in {"always", "consistent"}):
        return "P1"
    if severity == "major":
        return "P2"
    if severity == "moderate":
        return "P2"
    return "P3"
