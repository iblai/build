"use client";

import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { LayoutGrid, Settings, Shield } from "lucide-react";
import { InviteUserDialog } from "@iblai/iblai-js/web-containers";
import { useSubscriptionConfig } from "@iblai/iblai-js/web-utils";
import {
  PlatformAccountSheet,
  PlatformSidebar,
  useSidebar,
  type PlatformSidebarFooterActionId,
  type PlatformSidebarSectionConfig,
} from "@iblai/iblai-js/web-containers/next";
import { AdminModeSwitch } from "@/components/navbar/admin-mode-switch";
import { Logo } from "@/components/navbar/logo";
import { SearchDialog } from "@/components/projects/search-dialog";
import config from "@/lib/iblai/config";
import { platformPath } from "@/lib/iblai/tenant";
import { SECTIONS } from "@/lib/base/settings-sections";

type AccountTab = Exclude<PlatformSidebarFooterActionId, "notifications" | "invites">;

/**
 * The SDK's `PlatformSidebar`, the OS's shell (constitution IV): the logo, New project, Base's
 * rows (Search opens a dialog), the admin rows in Admin mode, and the SDK footer as shipped, its rows opening the
 * SDK's dialogs in place; a member gets Home and Profile. RBAC stays off, as in the rest of Base.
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
  const st = useTranslations("Settings");
  const router = useRouter();
  const { isMobile, setOpenMobile } = useSidebar();
  const [sheet, setSheet] = useState<AccountTab | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  // The platform's main organization, never Base's own setting (FR-016).
  const { mainTenantKey: platformMainOrg } = useSubscriptionConfig();
  // The SDK starts every section closed; open the one that holds the page.
  const pathname = usePathname() ?? "";
  const [openSection, setOpenSection] = useState<string | null>(() =>
    pathname.startsWith(platformPath("/admin")) ? "admin" : pathname.startsWith(platformPath("/settings")) ? "settings" : "base",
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
          { id: "home", label: t("home"), href: platformPath(), exact: true },
          // Building is an admin's (FR-015): a member is offered none of it (NAV-06).
          ...(isAdmin
            ? [
                { id: "search", label: t("search"), href: platformPath("/search") },
                { id: "projects", label: t("projects"), href: platformPath("/projects") },
                { id: "templates", label: t("templates"), href: platformPath("/templates") },
                { id: "connectors", label: t("connectors"), href: platformPath("/connectors") },
                { id: "automations", label: t("automations"), href: platformPath("/automations") },
              ]
            : []),
          { id: "profile", label: t("profile"), href: platformPath("/profile") },
        ],
      },
      // Search opens its dialog in place (FIND-01).
      onItemSelect: (id) => {
        if (id !== "search") return;
        if (isMobile) setOpenMobile(false);
        setSearchOpen(true);
        return false;
      },
    };
    // Settings opens its sections in the sidebar, the page showing one alone (spec 005 POLISH-02).
    const settings: PlatformSidebarSectionConfig = {
      type: "menu",
      menu: {
        id: "settings",
        label: t("settings"),
        icon: Settings,
        items: SECTIONS.map((s) => ({ id: s, label: st(`sections.${s}`), href: platformPath(`/settings/${s}`) })),
      },
    };
    // Below 768 px the top bar hides the Admin mode switch, so a phone's drawer holds it (SC-006).
    const phone: PlatformSidebarSectionConfig[] =
      isMobile && isAdmin ? [{ type: "custom", id: "admin-mode", render: () => <AdminModeSwitch className="px-2 py-2" /> }] : [];
    if (!isAdmin) return [base];
    if (!adminMode) return [base, settings, ...phone];
    return [
      base,
      settings,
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
      ...phone,
    ];
  }, [isAdmin, adminMode, t, st, isMobile, setOpenMobile]);

  return (
    <>
      <PlatformSidebar
        logo={<Logo tenantKey={tenantKey} />}
        primaryAction={
          isAdmin
            ? {
                label: t("newProject"),
                onClick: () => {
                  if (isMobile) setOpenMobile(false);
                  router.push(`${platformPath()}?new=1`);
                },
              }
            : null
        }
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
        mainPlatformKey={platformMainOrg}
        authUrl={config.authUrl()}
        currentSpa="base"
        platformBaseDomain={config.platformBaseDomain()}
        enableRbac={false}
        rbacPermissions={{}}
      />
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      <InviteUserDialog isOpen={inviteOpen} onClose={() => setInviteOpen(false)} tenant={tenantKey} />
    </>
  );
}
