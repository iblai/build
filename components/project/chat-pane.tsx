"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { Chat, type ChatConfig } from "@iblai/iblai-js/web-containers/next";
import {
  chatInputSliceActions,
  selectActiveChatMessages,
  selectSessionId,
  selectStatus,
  sessionCacheKey,
  useAxdToken,
  useCachedSessionId,
  useChatFileUpload,
  useUserTenants,
  useVisitingTenant,
} from "@iblai/iblai-js/web-utils";
import config from "@/lib/iblai/config";
import { redirectToAuthSpa } from "@/lib/iblai/auth-utils";
import { platformPath } from "@/lib/iblai/tenant";
import { STARTER_UPLOAD } from "@/lib/base/prompts";

/** Base's starter as the text upload the agent restores from (research.md R-B8). */
async function starterFile(): Promise<File> {
  const res = await fetch("/base-starter.zip");
  if (!res.ok) throw new Error(`the starter did not load (${res.status})`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return new File([btoa(binary)], STARTER_UPLOAD, { type: "text/plain" });
}

/**
 * The project's chat: the SDK `<Chat>` on the project's own session with Base's agent (R-D3).
 * The SDK sends a file only from its composer, so a project's first request waits there:
 * the description typed in and the starter attached, sent with one Send.
 */
export function ChatPane({
  org,
  me,
  agentId,
  sessionId,
  owner,
  firstRequest,
  on402,
  onFailure,
}: {
  org: string;
  me: string;
  agentId: string;
  sessionId: string;
  /** Only the session's own user may send in it; another admin reads it. */
  owner: boolean;
  /** The description, until the project's first request goes. */
  firstRequest: string | null;
  on402: () => void;
  onFailure: (error: unknown) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const dispatch = useDispatch();
  const [, saveCache] = useCachedSessionId();
  const axdToken = useAxdToken();
  const { userTenants } = useUserTenants();
  const { visitingTenant } = useVisitingTenant();
  const { uploadFiles } = useChatFileUpload({ org, userId: me });
  const activeSession = useSelector(selectSessionId);
  const status = useSelector(selectStatus);
  const messages = useSelector(selectActiveChatMessages);

  // <Chat> reads its session from the cache once, at mount; `?session=` keeps it from reopening another.
  const [seeded, setSeeded] = useState(false);
  useEffect(() => {
    saveCache((cache) => ({ ...cache, [sessionCacheKey(org, agentId)]: sessionId }));
    if (params.get("session") !== sessionId) router.replace(`${pathname}?session=${encodeURIComponent(sessionId)}`);
    setSeeded(true);
    // Once per project: the page remounts this pane for another one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const prepared = useRef(false);
  useEffect(() => {
    if (!owner || !firstRequest || prepared.current || activeSession !== sessionId) return;
    if (status === "pending" || status === "streaming" || messages.some((m) => m.role === "user")) return;
    prepared.current = true;
    dispatch(chatInputSliceActions.setTextareaInput(firstRequest));
    starterFile()
      .then((file) => uploadFiles([file]))
      .catch(onFailure);
  }, [owner, firstRequest, activeSession, sessionId, status, messages, dispatch, uploadFiles, onFailure]);

  const chatConfig: ChatConfig = {
    baseWsUrl: () => config.baseWsUrl(),
    supportEmail: () => config.supportEmail(),
    authUrl: () => config.authUrl(),
    mainTenantKey: config.mainTenantKey(),
    navigateToAdminBilling: () => router.push(platformPath("/admin/billing")),
    navigateToExplore: () => router.push(platformPath()),
    navigateToMentor: () => router.push(platformPath()),
    // Base says the credits ran out beside the request and shows how to add them (BUILD-07).
    on402Error: on402,
  };

  if (!seeded || params.get("session") !== sessionId) return null;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Chat
        key={sessionId}
        isPreviewMode={!owner}
        mentorId={agentId}
        tenantKey={org}
        config={chatConfig}
        redirectToAuthSpa={(to, key, logout) => void redirectToAuthSpa(to, key, logout)}
        username={me}
        userTenants={userTenants ?? []}
        visitingTenant={visitingTenant}
        axdToken={axdToken ?? ""}
        userIsStudent={false}
      />
    </div>
  );
}
