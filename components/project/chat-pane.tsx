"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { Chat, type ChatConfig } from "@iblai/iblai-js/web-containers/next";
import {
  chatActions,
  chatInputSliceActions,
  selectActiveChatMessages,
  selectSessionId,
  selectStatus,
  sessionCacheKey,
  useAxdToken,
  useCachedSessionId,
  useSubscriptionConfig,
  useUserTenants,
  useVisitingTenant,
} from "@iblai/iblai-js/web-utils";
import config from "@/lib/iblai/config";
import { redirectToAuthSpa } from "@/lib/iblai/auth-utils";
import { reportCreditsExhausted } from "@/lib/iblai/credits";
import { platformPath } from "@/lib/iblai/tenant";

const ARTIFACT_EVENTS = ["artifact-stream-start", "artifact-stream-end"];

/**
 * The project's chat: the SDK `<Chat>` on the project's own session with Base's agent (R-D3).
 * A project's first request waits in the composer, the description typed in, sent with one Send.
 */
export function ChatPane({
  org,
  me,
  agentId,
  sessionId,
  owner,
  firstRequest,
  on402,
  onShowVersion,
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
  /** The chat's file card opens the version in the preview, never the SDK's canvas. */
  onShowVersion: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const dispatch = useDispatch();
  const [, saveCache] = useCachedSessionId();
  const axdToken = useAxdToken();
  const { userTenants } = useUserTenants();
  const { visitingTenant } = useVisitingTenant();
  const { mainTenantKey } = useSubscriptionConfig();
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
  }, [owner, firstRequest, activeSession, sessionId, status, messages, dispatch]);

  // The SDK opens its canvas on these events whatever `features.canvas` says; stop them first.
  useEffect(() => {
    const stop = (event: Event) => event.stopImmediatePropagation();
    for (const name of ARTIFACT_EVENTS) window.addEventListener(name, stop, { capture: true });
    return () => {
      for (const name of ARTIFACT_EVENTS) window.removeEventListener(name, stop, { capture: true });
    };
  }, []);

  const chatConfig: ChatConfig = {
    baseWsUrl: () => config.baseWsUrl(),
    supportEmail: () => config.supportEmail(),
    authUrl: () => config.authUrl(),
    // The platform's main organization, never Base's own setting (FR-016).
    mainTenantKey,
    // The SDK's canvas would open inside the chat column (BUILD-21).
    features: { canvas: false },
    navigateToAdminBilling: () => router.push(platformPath("/admin/billing")),
    navigateToExplore: () => router.push(platformPath()),
    navigateToMentor: () => router.push(platformPath()),
    // Base says the credits ran out beside the request and shows how to add them (BUILD-07).
    // The SDK hands a 402 over without ending the turn, so the turn ends here.
    on402Error: (frame) => {
      on402();
      dispatch(chatActions.setStatus("error"));
      dispatch(chatActions.setStreaming(false));
      // The admin's next step opens at once, as for every other refusal (FR-009).
      reportCreditsExhausted(frame && typeof frame === "object" ? frame : undefined);
    },
  };

  if (!seeded || params.get("session") !== sessionId) return null;
  return (
    <div
      className="flex min-h-0 flex-1 flex-col px-4 md:pr-0 md:pl-8"
      onClickCapture={(event) => {
        if (!(event.target as Element).closest('[data-testid="canvas-open-button"]')) return;
        event.stopPropagation();
        onShowVersion();
      }}
    >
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
