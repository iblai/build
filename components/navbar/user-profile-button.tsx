'use client';

import { UserProfileDropdown } from '@iblai/iblai-js/web-containers/next';
import { openOrganizationChooser } from '@/lib/iblai/platform-switch';

interface UserProfileButtonProps {
  username?: string;
  email: string;
  mainPlatformKey: string;
  isAdmin: boolean;
  /** An admin in Admin mode: the only one shown the platform row. */
  liveAdmin: boolean;
  tenantKey: string;
  currentTenant?: any;
  userTenants?: any[];
  authURL: string;
  onLogout: () => void;
  onTenantUpdate?: (tenant: any) => void;
  onAccountDeleted?: () => void;
}

export function UserProfileButton({
  username,
  email,
  mainPlatformKey,
  isAdmin,
  liveAdmin,
  tenantKey,
  currentTenant,
  userTenants = [],
  authURL,
  onLogout,
  onTenantUpdate,
  onAccountDeleted,
}: UserProfileButtonProps) {
  return (
    <UserProfileDropdown
      email={email}
      mainPlatformKey={mainPlatformKey}
      username={username}
      userIsAdmin={isAdmin}
      userIsStudent={false}
      tenantKey={tenantKey}
      currentTenant={currentTenant}
      userTenants={userTenants}
      showProfileTab={true}
      showAccountTab={false}
      showTenantSwitcher={liveAdmin}
      // Multi-org: opens the sign-in app's chooser to move to another platform.
      showOrganizationsLink={true}
      onOrganizationsClick={() => openOrganizationChooser(tenantKey)}
      showHelpLink={false}
      showLogoutButton={true}
      showLearnerModeSwitch={false}
      currentPlan=""
      authURL={authURL}
      onLogout={onLogout}
      onTenantUpdate={onTenantUpdate ?? (() => {})}
      onAccountDeleted={onAccountDeleted}
    />
  );
}
