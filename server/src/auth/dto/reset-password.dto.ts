import { z } from "zod";

// Deliberately no cross-field .refine() for password === confirmPassword
// here — same reasoning as complete-activation.dto.ts: that would run in
// the ZodValidationPipe before the controller ever reaches
// AuthService.resetPassword(), which would 400 a request with a bogus
// token before the token lookup ever runs, leaking which check would have
// failed first. The match check happens in the service instead, after the
// token is confirmed valid.
export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Reset token is required"),
  password: z.string().min(1, "Password is required"),
  confirmPassword: z.string().min(1, "Please confirm your password"),
});

export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
