"use client";

import { use } from "react";
import { AuthGuard } from "@/components/common/AuthGuard";
import { WorkspaceLayout } from "@/components/layout/WorkspaceLayout";
import { ChatWindow } from "@/components/chat/ChatWindow";

export default function ThreadPage({ params }: { params: Promise<{ projectId: string; sessionId: string }> }) {
  const { projectId, sessionId } = use(params);
  return (
    <AuthGuard>
      <WorkspaceLayout projectId={projectId}>
        <ChatWindow sessionId={sessionId} />
      </WorkspaceLayout>
    </AuthGuard>
  );
}
