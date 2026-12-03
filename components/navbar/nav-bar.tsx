'use client';

import { UserProfileButton } from './user-profile-button';
import { AdminModeSwitch } from './admin-mode-switch';
import {
  CreditBalance,
  NotificationDropdown,
  isPlatformNavbarCreditBalanceVisible,
} from '@iblai/iblai-js/web-containers';
import { SidebarTrigger } from '@iblai/iblai-js/web-containers/next';
import { useUserIsOnTrial } from '@iblai/iblai-js/web-utils';
import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { platformPath } from '@/lib/iblai/tenant';
import config from '@/lib/iblai/config';
import { useAdminMode } from '@/lib/iblai/admin-mode';

interface NavBarProps {
  tenantKey: string;
  username?: string;
  email: string;
  /** The platform's main organization (`useSubscriptionConfig().mainTenantKey`), never this app's. */
  mainPlatformKey: string;
  isAdmin: boolean;
  currentTenant?: any;
  userTenants?: any[];
  authURL: string;
  onLogout: () => void;
  onTenantUpdate?: (tenant: any) => void;
  onAccountDeleted?: () => void;
  showNotifications?: boolean;
  showProfileDropdown?: boolean;
  showCreditBalance?: boolean;
  creditRedirectUrl?: string;
}

/** The top bar inside the SDK shell's inset: the sidebar toggle and the account cluster. */
export function NavBar({
  tenantKey,
  username,
  email,
  mainPlatformKey,
  isAdmin,
  currentTenant,
  userTenants,
  authURL,
  onLogout,
  onTenantUpdate,
  onAccountDeleted,
  showNotifications = true,
  showProfileDropdown = true,
  showCreditBalance = true,
  creditRedirectUrl,
}: NavBarProps) {
  const router = useRouter();
  const { adminMode } = useAdminMode();
  const userOnFreeTrial = useUserIsOnTrial();

  // The SDK's own rule for the credit balance (the OS navbar uses the same
  // one): billing on, the organization sells credits (or is the platform's
  // main one, where free-trial users live), and the viewer can act on them —
  // an admin in Admin mode or a free-trial user — and is signed in.
  const creditBalanceVisible =
    showCreditBalance &&
    isPlatformNavbarCreditBalanceVisible({
      tenantKey,
      currentTenant: currentTenant
        ? { key: currentTenant.key, show_paywall: currentTenant.show_paywall }
        : null,
      stripeEnabled: config.stripeEnabled(),
      isLiveAdmin: isAdmin && adminMode,
      userOnFreeTrial,
      mainPlatformKey,
      currentUserEmail: email,
      username: username ?? '',
    }) &&
    !!username &&
    !!email;

  const handleViewNotifications = useCallback(
    (notificationId?: string) => {
      router.push(platformPath(`/notifications/${notificationId ?? ''}`));
    },
    [router],
  );

  return (
    <header className="h-16 flex-shrink-0 border-b border-[var(--border-color)] bg-[var(--navbar-bg,#fff)] md:h-20">
      <div className="flex h-full items-center justify-between px-4 sm:px-6 md:px-6 lg:px-8">
        {/* The SDK sidebar's own toggle: the phone's sheet, the desktop's rail. */}
        <SidebarTrigger />

        <div className="flex items-center space-x-4">
          {/* Org admins: view the app as a member (User) or manage it (Admin). */}
          <AdminModeSwitch className="hidden md:flex" />

          {creditBalanceVisible && (
            <CreditBalance
              tenant={tenantKey}
              enabled={true}
              username={username ?? ''}
              mainPlatformKey={mainPlatformKey}
              currentUserEmail={email}
              redirectUrl={
                creditRedirectUrl ??
                (typeof window !== 'undefined'
                  ? window.location.origin
                  : '')
              }
            />
          )}

          {showNotifications && (
            <NotificationDropdown
              org={tenantKey}
              userId={username ?? ''}
              isAdmin={isAdmin}
              onViewNotifications={handleViewNotifications}
            />
          )}

          {showProfileDropdown && (
            <div className="relative">
              <UserProfileButton
                username={username}
                email={email}
                mainPlatformKey={mainPlatformKey}
                isAdmin={isAdmin}
                tenantKey={tenantKey}
                currentTenant={currentTenant}
                userTenants={userTenants}
                authURL={authURL}
                onLogout={onLogout}
                onTenantUpdate={onTenantUpdate}
                onAccountDeleted={onAccountDeleted}
              />
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
