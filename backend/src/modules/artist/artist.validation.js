import { z } from "zod";
import { CATALOG } from "../../config/catalog.js";

const SERVICES = Object.keys(CATALOG);

export const updateProfileSchema = z.object({
    bio: z.string().trim().max(1000).optional(),
    city: z.string().trim().max(100).optional(),
    services: z
        .array(z.string().refine((s) => SERVICES.includes(s), "Unknown service"))
        .max(10)
        .optional(),
    availability: z.boolean().optional(),
});
