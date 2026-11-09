"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AuthGuard } from "@/components/common/AuthGuard";
import { LoadingState } from "@/components/common/LoadingState";

function GoToProjects() {
  const router = useRouter();
  useEffect(() => { router.replace("/projects"); }, [router]);
  return <div className="flex h-dvh items-center justify-center"><LoadingState label="Opening your projects" /></div>;
}

export default function Home() {
  return <AuthGuard><GoToProjects /></AuthGuard>;
}
