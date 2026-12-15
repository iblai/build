'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { usePathname, useRouter } from 'next/navigation';
import { useSubscriptionConfig } from '@iblai/iblai-js/web-utils';
import { SidebarInset, SidebarProvider } from '@iblai/iblai-js/web-containers/next';
import { NavBar } from '@/components/navbar/nav-bar';
import { BaseSidebar } from '@/components/platform/base-sidebar';
import config from '@/lib/iblai/config';
import { resolveAppTenant, readTenants, isTenantAdmin, platformPath, platformRefusal } from '@/lib/iblai/tenant';
import { PlatformRefused } from '@/components/platform/platform-refused';
import { handleLogout } from '@/lib/iblai/auth-utils';
import { AdminModeProvider } from '@/lib/iblai/admin-mode';
import { platformHome } from '@/lib/iblai/platform-switch';
import { PlatformSwitchHold } from '@/lib/iblai/platform-switch-hold';
import { useFollowPlatformSwitch } from '@/lib/iblai/use-follow-platform-switch';
import { CreditExhaustionHandler } from '@/components/credit-exhaustion-handler';
import { OnboardingDialog } from '@/components/onboarding/onboarding-dialog';

type Session = {
  tenantKey: string;
  username?: string;
  email: string;
  isAdmin: boolean;
  tenants: any[];
  currentTenant?: any;
};

// Read synchronously on the first client render: the providers hold this tree
// until mounted, and the SDK dropdown fetches by `username` on mount.
function readSession(): Session {
  const session: Session = { tenantKey: '', email: '', isAdmin: false, tenants: [] };
  if (typeof window === 'undefined') return session;
  try {
    const raw = localStorage.getItem('userData');
    if (raw) {
      const parsed = JSON.parse(raw);
      session.username = parsed.user_nicename ?? parsed.username ?? undefined;
      session.email = parsed.user_email ?? parsed.email ?? '';
    }
  } catch {}
  session.tenantKey = resolveAppTenant();
  session.tenants = readTenants();
  session.currentTenant = session.tenants.find((t) => t.key === session.tenantKey);
  session.isAdmin = isTenantAdmin();
  return session;
}

/**
 * Everything under /platform/[tenantKey]: the SDK's sidebar and inset, the OS's shell
 * (constitution IV), around the top bar and the page.
 */
export default function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const t = useTranslations('Nav');
  const [session] = useState(readSession);
  // Org admins start in Admin mode and can switch to the member's view.
  const [adminMode, setAdminMode] = useState(true);
  const { tenantKey, username, email, isAdmin, tenants, currentTenant } = session;
  const liveAdmin = isAdmin && adminMode;
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  // The platform's main organization (`main` unless the provider says
  // otherwise): the SDK's credits flows key the free trial and the plan list on it.
  const { mainTenantKey: platformMainOrg } = useSubscriptionConfig();
  // The SDK's provider remembers the sidebar's state in a cookie.
  const [sidebarOpen] = useState(
    () => typeof document === 'undefined' || !/(?:^|; )sidebar_state=false(?:;|$)/.test(document.cookie),
  );

  // Another tab's switch: follow it home, unless a page holds work (FR-005, FR-014).
  const [busy, setBusy] = useState(false);
  const switchedTo = useFollowPlatformSwitch(tenantKey, busy, platformHome);
  // Named from the list this tab loaded with: the other tab's sign-in has just cleared it.
  const hold = useMemo(() => {
    const name = tenants.find((t) => t.key === switchedTo)?.platform_name;
    return { heldFor: switchedTo ? { key: switchedTo, name: name || switchedTo } : null, setBusy };
  }, [switchedTo, tenants]);

  // The admin area is admin-only, in Admin mode only.
  const inAdmin = pathname.startsWith(platformPath('/admin'));
  useEffect(() => {
    if (inAdmin && !liveAdmin) router.replace(platformPath());
  }, [inAdmin, liveAdmin, router]);

  const refusal = platformRefusal(tenantKey, tenants);
  if (refusal) return <PlatformRefused reason={refusal} />;

  return (
    <AdminModeProvider isAdmin={isAdmin} mode={adminMode} setMode={setAdminMode}>
      <PlatformSwitchHold value={hold}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:text-gray-900 focus:shadow-md focus:ring-1 focus:ring-gray-300"
        >
          {t('skipToContent')}
        </a>
        <SidebarProvider defaultOpen={sidebarOpen} className="min-h-0">
          <BaseSidebar
            tenantKey={tenantKey}
            username={username}
            email={email}
            isAdmin={isAdmin}
            adminMode={adminMode}
            currentTenant={currentTenant}
          />
          {/* The shell fills the safe area; the body carries the insets as padding. */}
          <SidebarInset
            asChild
            className="flex h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom))] min-w-0 flex-col overflow-hidden bg-[var(--sidebar-bg,#fafbfc)]"
          >
            <div>
              <NavBar
                tenantKey={tenantKey}
                username={username}
                email={email}
                mainPlatformKey={platformMainOrg}
                isAdmin={isAdmin}
                currentTenant={currentTenant}
                userTenants={tenants}
                authURL={config.authUrl()}
                onLogout={() => handleLogout()}
              />
              {/* The plan picker / contact-admin notice the SDK opens when credits run out. */}
              <CreditExhaustionHandler
                onAddCredits={() => {
                  setAdminMode(true);
                  router.push(platformPath('/admin/billing'));
                }}
              />
              {/* Name, role and size, once per user (ONB-01). */}
              <OnboardingDialog />
              <main
                id="main-content"
                tabIndex={-1}
                className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto outline-none"
              >
                {/* Every page fades in; the glow is Home's alone (spec 006 DENSE-09). */}
                <div key={pathname} className="base-fade relative isolate flex min-h-0 flex-1 flex-col">
                  {inAdmin && !liveAdmin ? null : children}
                </div>
              </main>
            </div>
          </SidebarInset>
        </SidebarProvider>
      </PlatformSwitchHold>
    </AdminModeProvider>
  );
}
