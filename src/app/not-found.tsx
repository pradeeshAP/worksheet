import Link from "next/link";
import { Home, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/shared/logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-muted/30 px-6 text-center">
      <LogoMark className="size-14" />
      <div className="space-y-2">
        <p className="text-6xl font-bold tracking-tighter text-primary">404</p>
        <h1 className="text-xl font-semibold">Page not found</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          The page you&apos;re looking for doesn&apos;t exist or may have been moved.
        </p>
      </div>
      <div className="flex gap-3">
        <Button asChild variant="outline">
          <Link href="/dashboard">
            <Compass className="size-4" /> Go to Dashboard
          </Link>
        </Button>
        <Button asChild>
          <Link href="/">
            <Home className="size-4" /> Home
          </Link>
        </Button>
      </div>
    </div>
  );
}
