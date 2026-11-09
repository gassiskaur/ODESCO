"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuthGuard } from "@/components/common/AuthGuard";
import { LoadingState } from "@/components/common/LoadingState";
import { researchApi } from "@/lib/api-client";

/** Opening a project lands you in its most recent thread (or starts the first one). */
function OpenProject({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const threads = await researchApi.listSessions(projectId);
        const target = threads[0] ?? (await researchApi.createSession("New thread", projectId));
        if (!cancelled) router.replace(`/projects/${projectId}/sessions/${target.id}`);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => { cancelled = true; };
  }, [projectId, router]);

  if (failed) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 text-center">
        <p className="text-lg font-semibold">We couldn&apos;t open that project.</p>
        <Link href="/projects" className="font-semibold underline decoration-blush-deep decoration-2 underline-offset-4">Back to your projects</Link>
      </div>
    );
  }
  return <div className="flex h-dvh items-center justify-center"><LoadingState label="Opening your project" /></div>;
}

export default function ProjectEntry({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  return <AuthGuard><OpenProject projectId={projectId} /></AuthGuard>;
}
