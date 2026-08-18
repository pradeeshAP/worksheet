import { z } from "zod";

// Deliberately no cross-field .refine() for password === confirmPassword
// here: that would run in the ZodValidationPipe, before the controller ever
// reaches ActivationService.complete() — which would 400 a request with a
// bogus token before the token lookup ever runs, leaking which check would
// have failed first. The match check happens in the service instead, after
// the token is confirmed valid.
export const completeActivationSchema = z.object({
  password: z.string().min(1, "Password is required"),
  confirmPassword: z.string().min(1, "Please confirm your password"),
});

export type CompleteActivationDto = z.infer<typeof completeActivationSchema>;
