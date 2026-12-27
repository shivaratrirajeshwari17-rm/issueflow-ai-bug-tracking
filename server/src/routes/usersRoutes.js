import { Router } from "express";
import { z } from "zod";
import { User } from "../models/User.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { publicUser } from "../services/authService.js";

const router = Router();
router.use(requireAuth());

router.get("/", requireRole("Admin", "Manager"), async (request, response, next) => {
  try {
    const page = Math.max(1, Number(request.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(request.query.limit || 20)));
    const filter = request.query.role ? { role: request.query.role } : {};
    const [users, total] = await Promise.all([
      User.find(filter).skip((page - 1) * limit).limit(limit).sort({ createdAt: -1 }),
      User.countDocuments(filter)
    ]);
    response.json({ data: users.map(publicUser), page, limit, total });
  } catch (error) { next(error); }
});

router.patch("/:id", requireRole("Admin"), async (request, response, next) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2).max(100).optional(),
      isActive: z.boolean().optional(),
      availability: z.boolean().optional(),
      capacity: z.number().int().min(1).optional(),
      skills: z.array(z.object({ category: z.enum(["UI", "Backend", "Database", "Authentication", "Performance", "Other"]), level: z.number().int().min(1).max(5) })).optional()
    });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw { status: 400, code: "VALIDATION_ERROR", message: "Invalid request", details: parsed.error.issues };
    const user = await User.findByIdAndUpdate(request.params.id, parsed.data, { returnDocument: "after", runValidators: true });
    if (!user) throw { status: 404, code: "NOT_FOUND", message: "User not found" };
    response.json({ data: publicUser(user) });
  } catch (error) { next(error); }
});

router.patch("/:id/role", requireRole("Admin"), async (request, response, next) => {
  try {
    const parsed = z.object({ role: z.enum(["Admin", "Manager", "Developer", "Reporter"]) }).safeParse(request.body);
    if (!parsed.success) throw { status: 400, code: "VALIDATION_ERROR", message: "Invalid role", details: parsed.error.issues };
    const user = await User.findByIdAndUpdate(request.params.id, { role: parsed.data.role }, { returnDocument: "after", runValidators: true });
    if (!user) throw { status: 404, code: "NOT_FOUND", message: "User not found" };
    response.json({ data: publicUser(user) });
  } catch (error) { next(error); }
});

export default router;
