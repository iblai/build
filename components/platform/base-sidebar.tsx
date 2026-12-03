"use client";

import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { LayoutGrid, Shield } from "lucide-react";
import { InviteUserDialog } from "@iblai/iblai-js/web-containers";
import {
  PlatformAccountSheet,
  PlatformSidebar,
  useSidebar,
  type PlatformSidebarFooterActionId,
  type PlatformSidebarSectionConfig,
} from "@iblai/iblai-js/web-containers/next";
import { Logo } from "@/components/navbar/logo";
import config from "@/lib/iblai/config";
import { platformPath } from "@/lib/iblai/tenant";

type AccountTab = Exclude<PlatformSidebarFooterActionId, "notifications" | "invites">;

/**
 * The SDK's `PlatformSidebar`, the OS's shell (constitution IV): the logo, New project, Base's
 * rows, the admin rows in Admin mode, and the SDK footer as shipped, its rows opening the
 * SDK's dialogs in place. RBAC stays off, as in the rest of the starter (account-panel.tsx).
 */
export function BaseSidebar({
  tenantKey,
  username,
  email,
  isAdmin,
  adminMode,
  currentTenant,
}: {
  tenantKey: string;
  username?: string;
  email: string;
  isAdmin: boolean;
  adminMode: boolean;
  currentTenant?: { key?: string | null } | null;
}) {
  const t = useTranslations("Nav");
  const router = useRouter();
  const { isMobile, setOpenMobile } = useSidebar();
  const [sheet, setSheet] = useState<AccountTab | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  // The SDK starts every section closed; open the one that holds the page.
  const pathname = usePathname() ?? "";
  const [openSection, setOpenSection] = useState<string | null>(() =>
    pathname.startsWith(platformPath("/admin")) ? "admin" : "base",
  );

  // The SDK closes the phone's sheet only for its own links; a dialog opened here closes it first.
  const onFooterAction = useCallback(
    (id: PlatformSidebarFooterActionId) => {
      if (isMobile) setOpenMobile(false);
      if (id === "notifications") router.push(platformPath("/notifications"));
      else if (id === "invites") setInviteOpen(true);
      else setSheet(id);
    },
    [isMobile, setOpenMobile, router],
  );

  const sections = useMemo<PlatformSidebarSectionConfig[]>(() => {
    const base: PlatformSidebarSectionConfig = {
      type: "menu",
      menu: {
        id: "base",
        label: t("base"),
        icon: LayoutGrid,
        items: [
          { id: "projects", label: t("home"), href: platformPath(), exact: true },
          { id: "profile", label: t("profile"), href: platformPath("/profile") },
        ],
      },
    };
    if (!(isAdmin && adminMode)) return [base];
    return [
      base,
      {
        type: "menu",
        menu: {
          id: "admin",
          label: t("admin"),
          icon: Shield,
          items: [
            { id: "users", label: t("users"), href: platformPath("/admin/users") },
            { id: "analytics", label: t("analytics"), href: platformPath("/admin/analytics") },
            { id: "billing", label: t("billing"), href: platformPath("/admin/billing") },
            { id: "memory", label: t("memory"), href: platformPath("/admin/memory") },
            { id: "organization", label: t("organization"), href: platformPath("/admin/organization") },
          ],
        },
      },
    ];
  }, [isAdmin, adminMode, t]);

  return (
    <>
      <PlatformSidebar
        logo={<Logo />}
        primaryAction={{
          label: t("newProject"),
          onClick: () => {
            if (isMobile) setOpenMobile(false);
            router.push(platformPath());
          },
        }}
        sections={sections}
        openSectionId={openSection === "admin" && !(isAdmin && adminMode) ? "base" : openSection}
        onOpenSectionChange={setOpenSection}
        footer={{
          isAdmin,
          isLiveAdmin: isAdmin && adminMode,
          enableRbac: false,
          rbacPermissions: {},
          tenantKey,
          currentTenant: currentTenant ?? null,
          notificationsAllowed: true,
          invitesUserTypeAllowed: true,
          onAction: onFooterAction,
        }}
      />
      <PlatformAccountSheet
        tab={sheet}
        onClose={() => setSheet(null)}
        tenantKey={tenantKey}
        username={username ?? ""}
        email={email}
        onInviteClick={() => setInviteOpen(true)}
        mainPlatformKey={config.mainTenantKey()}
        authUrl={config.authUrl()}
        currentSpa="base"
        platformBaseDomain={config.platformBaseDomain()}
        enableRbac={false}
        rbacPermissions={{}}
      />
      <InviteUserDialog isOpen={inviteOpen} onClose={() => setInviteOpen(false)} tenant={tenantKey} />
    </>
  );
}
