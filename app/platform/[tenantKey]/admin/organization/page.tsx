"use client";

import { AccountPanel } from "@/components/admin/account-panel";
import { OrgSettingsForm } from "@/components/settings/org-settings";

/**
 * The org's identity (name, logos, support email, help center — the SDK
 * Organization tab) plus this app's own org-level settings.
 */
export default function AdminOrganizationPage() {
  return (
    <>
      <AccountPanel tab="organization" />
      <OrgSettingsForm />
    </>
  );
}
