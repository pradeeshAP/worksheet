"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { AlertTriangle, Building2, CheckCircle2, IdCard, KeyRound, Loader2, Mail, UserCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/shared/password-input";
import { activationApi, type ActivationPreview } from "@/services/api";
import { ApiError } from "@/services/api-client";

const passwordSchema = z
  .object({
    password: z.string().min(10, "Use at least 10 characters"),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: "Passwords do not match", path: ["confirm"] });
type PasswordValues = z.infer<typeof passwordSchema>;

function DetailRow({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border bg-muted/30 px-3.5 py-3">
      <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-medium">{value}</p>
      </div>
    </div>
  );
}

export default function ActivateAccountPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params.token;

  const [loading, setLoading] = React.useState(true);
  const [preview, setPreview] = React.useState<ActivationPreview | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [step, setStep] = React.useState<"review" | "password">("review");
  const [submitting, setSubmitting] = React.useState(false);
  const [done, setDone] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    activationApi
      .preview(token)
      .then((data) => {
        if (!cancelled) setPreview(data);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof ApiError ? err.message : "This activation link is invalid or has expired.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema) });

  const onSubmit = async (values: PasswordValues) => {
    setSubmitting(true);
    try {
      await activationApi.complete(token, values.password, values.confirm);
      setDone(true);
      toast.success("Account activated");
      setTimeout(() => router.replace("/login"), 1800);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Could not activate your account.";
      setError("password", { message });
      toast.error("Activation failed", { description: message });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
        Checking your invitation…
      </div>
    );
  }

  if (loadError || !preview) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="space-y-5 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-destructive/12 text-destructive">
          <AlertTriangle className="size-7" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight">Invalid invitation</h1>
          <p className="text-sm text-muted-foreground">
            {loadError ?? "This activation link is invalid or has expired."} Ask your administrator to resend your invite.
          </p>
        </div>
        <Button asChild className="w-full" size="lg">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </motion.div>
    );
  }

  if (done) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="space-y-5 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-success/12 text-success">
          <CheckCircle2 className="size-7" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight">You&apos;re all set, {preview.name.split(" ")[0]}</h1>
          <p className="text-sm text-muted-foreground">Redirecting you to sign in…</p>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        {(["review", "password"] as const).map((s, i) => (
          <React.Fragment key={s}>
            <div
              className={`flex size-6 items-center justify-center rounded-full text-[11px] font-semibold ${
                step === s || (s === "review" && step === "password")
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {i + 1}
            </div>
            {i === 0 && <div className={`h-px flex-1 ${step === "password" ? "bg-primary" : "bg-border"}`} />}
          </React.Fragment>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {step === "review" ? (
          <motion.div key="review" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} className="space-y-6">
            <div className="space-y-1.5">
              <h1 className="text-2xl font-semibold tracking-tight">Welcome, {preview.name.split(" ")[0]}</h1>
              <p className="text-sm text-muted-foreground">
                Your administrator set up an account for you. Confirm these details are correct before you continue.
              </p>
            </div>

            <div className="space-y-2.5">
              <DetailRow icon={UserCircle2} label="Full name" value={preview.name} />
              <DetailRow icon={Mail} label="Work email" value={preview.email} />
              <DetailRow icon={IdCard} label="Employee ID" value={preview.employeeId} />
              {preview.designation && <DetailRow icon={Building2} label="Designation" value={preview.designation} />}
            </div>

            <Button size="lg" className="w-full" onClick={() => setStep("password")}>
              Looks good, continue
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Not you, or something looks wrong? Contact your administrator before continuing.
            </p>
          </motion.div>
        ) : (
          <motion.div key="password" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} className="space-y-6">
            <div className="space-y-1.5">
              <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <KeyRound className="size-5" />
              </div>
              <h1 className="text-2xl font-semibold tracking-tight">Create your password</h1>
              <p className="text-sm text-muted-foreground">This is what you&apos;ll use to sign in from now on.</p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <PasswordInput
                  id="password"
                  placeholder="At least 10 characters"
                  autoComplete="new-password"
                  aria-invalid={!!errors.password}
                  {...register("password")}
                />
                {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm">Confirm password</Label>
                <PasswordInput
                  id="confirm"
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                  aria-invalid={!!errors.confirm}
                  {...register("confirm")}
                />
                {errors.confirm && <p className="text-xs text-destructive">{errors.confirm.message}</p>}
              </div>

              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setStep("review")} disabled={submitting}>
                  Back
                </Button>
                <Button type="submit" size="lg" className="flex-1" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> Activating…
                    </>
                  ) : (
                    "Activate account"
                  )}
                </Button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
