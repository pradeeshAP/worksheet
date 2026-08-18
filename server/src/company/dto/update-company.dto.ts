import { z } from "zod";

export const updateCompanySchema = z.object({
  name: z.string().min(1, "Company name is required").optional(),
  legalName: z.string().nullable().optional(),
  tagline: z.string().nullable().optional(),
  product: z.string().nullable().optional(),
  industry: z.string().nullable().optional(),
  website: z.string().nullable().optional(),
  supportEmail: z.string().nullable().optional(),
  supportPhone: z.string().nullable().optional(),
  addressLine: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  postalCode: z.string().nullable().optional(),
  timezone: z.string().min(1).optional(),
  foundedYear: z.number().int().nullable().optional(),
  taxId: z.string().nullable().optional(),
  logoUrl: z.string().nullable().optional(),
  companySize: z.string().nullable().optional(),
  workingHours: z.string().nullable().optional(),
  linkedin: z.string().nullable().optional(),
  twitter: z.string().nullable().optional(),
});

export type UpdateCompanyDto = z.infer<typeof updateCompanySchema>;
