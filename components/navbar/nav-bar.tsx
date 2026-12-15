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
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { pageTitle } from '@/lib/base/page-titles';
import { platformPath } from '@/lib/iblai/tenant';
import { loginReturnUrl } from '@/lib/iblai/auth-utils';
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
  const t = useTranslations('Nav');
  const page = pageTitle(usePathname() ?? '');
  const platformName = (currentTenant?.platform_name as string | undefined) || tenantKey;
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
    <header className="h-14 flex-shrink-0 border-b border-[var(--border-color)] bg-[var(--navbar-bg,#fff)]">
      <div className="flex h-full items-center justify-between px-4 sm:px-6 md:px-6 lg:px-8">
        {/* The SDK sidebar's own toggle: the phone's sheet, the desktop's rail. */}
        <div className="flex min-w-0 items-center gap-3">
          <SidebarTrigger />
          {/* Where you are: the platform, then the page (spec 005 POLISH-04). */}
          <nav aria-label={t('trail')} className="min-w-0">
            <ol className="flex min-w-0 items-center gap-2 text-sm">
              <li className="hidden min-w-0 items-center gap-2 sm:flex">
                <Link href={platformPath()} title={platformName} className="truncate text-gray-500 hover:text-gray-900">
                  {platformName}
                </Link>
                {page ? <span aria-hidden className="text-gray-300">/</span> : null}
              </li>
              {page ? (
                <li aria-current="page" className="truncate font-medium text-gray-900">
                  {t(page)}
                </li>
              ) : null}
            </ol>
          </nav>
        </div>

        <div className="flex shrink-0 items-center space-x-4">
          {/* Org admins: view the app as a member (User) or manage it (Admin). */}
          <AdminModeSwitch className="hidden md:flex" />

          {creditBalanceVisible && (
            <CreditBalance
              tenant={tenantKey}
              enabled={true}
              username={username ?? ''}
              mainPlatformKey={mainPlatformKey}
              currentUserEmail={email}
              // The platform refuses a checkout return on Base's domain: back through the sign-in page (FR-016).
              redirectUrl={creditRedirectUrl ?? loginReturnUrl()}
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
                liveAdmin={isAdmin && adminMode}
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
