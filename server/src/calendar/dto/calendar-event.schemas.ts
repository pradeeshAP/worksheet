import { z } from "zod";

export const eventCategorySchema = z.enum([
  "meeting",
  "deadline",
  "task",
  "reminder",
  "birthday",
  "holiday",
  "personal",
  "company",
]);
export const recurrenceSchema = z.enum(["none", "daily", "weekly", "monthly"]);

// No `.default()` here — see work-update.schemas.ts's comment on the same
// pattern. Defaults only belong on the create schema, not anything a
// `.partial()` update schema is built from.
const baseEventFields = {
  title: z.string().min(1, "Title is required"),
  category: eventCategorySchema,
  start: z.string().min(1),
  end: z.string().min(1),
  allDay: z.boolean(),
  // `.nullable()` because these are nullable DB columns — an event read back
  // with them unset and re-saved (the same class of bug fixed in
  // create-employee.dto.ts) would otherwise send an explicit `null` that
  // plain `.optional()` rejects.
  location: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  attendees: z.array(z.string()).optional(),
  reminderMinutes: z.number().int().nonnegative().nullable().optional(),
  recurrence: recurrenceSchema,
};

export const createEventSchema = z.object({
  ...baseEventFields,
  allDay: z.boolean().default(false),
  recurrence: recurrenceSchema.default("none"),
});
export type CreateEventDto = z.infer<typeof createEventSchema>;

export const updateEventSchema = z.object(baseEventFields).partial();
export type UpdateEventDto = z.infer<typeof updateEventSchema>;
