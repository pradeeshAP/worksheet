import { z } from "zod";
import { baseEmployeeSchema } from "./create-employee.dto";

// Built from the defaults-free base (not createEmployeeSchema) — see the
// comment on baseEmployeeFields for why that distinction matters here.
export const updateEmployeeSchema = baseEmployeeSchema.partial();

export type UpdateEmployeeDto = z.infer<typeof updateEmployeeSchema>;
