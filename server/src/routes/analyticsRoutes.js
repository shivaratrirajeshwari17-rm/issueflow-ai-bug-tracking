import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import {
  accessibleAnalyticsScope,
  getAnalyticsDistribution,
  getAnalyticsSummary,
  getAnalyticsTrends,
  getAnalyticsWorkload
} from "../services/analyticsService.js";

const router = Router();
router.use(requireAuth());

router.get("/summary", async (request, response, next) => {
  try {
    const { projectIds } = await accessibleAnalyticsScope(request.user);
    response.json({ data: await getAnalyticsSummary(projectIds) });
  } catch (error) { next(error); }
});

router.get("/trends", async (request, response, next) => {
  try {
    const parsed = z.object({ days: z.coerce.number().int().min(7).max(365).default(30) }).safeParse(request.query);
    if (!parsed.success) throw { status: 400, code: "VALIDATION_ERROR", message: "Invalid trend range", details: parsed.error.issues };
    const { projectIds } = await accessibleAnalyticsScope(request.user);
    response.json({ data: await getAnalyticsTrends(projectIds, parsed.data.days) });
  } catch (error) { next(error); }
});

router.get("/distribution", async (request, response, next) => {
  try {
    const { projectIds } = await accessibleAnalyticsScope(request.user);
    response.json({ data: await getAnalyticsDistribution(projectIds) });
  } catch (error) { next(error); }
});

router.get("/workload", async (request, response, next) => {
  try {
    const { projectIds, teamIds } = await accessibleAnalyticsScope(request.user);
    response.json({ data: await getAnalyticsWorkload(projectIds, teamIds) });
  } catch (error) { next(error); }
});

export default router;
