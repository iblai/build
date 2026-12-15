'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import config from '@/lib/iblai/config';
import { readTenants } from '@/lib/iblai/tenant';

/**
 * The platform's own logo, as the platform answers for it (its upload, else ibl.ai's), linking to
 * its Home; its name stands in if the image cannot load (spec 004 LOGO-01 to LOGO-07).
 */
export function Logo({ tenantKey }: { tenantKey: string }) {
  const [name, setName] = useState(tenantKey);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const entry = readTenants().find((t) => t.key === tenantKey);
    setName(entry?.platform_name || tenantKey);
    setFailed(false);
  }, [tenantKey]);

  return (
    <Link href={`/platform/${tenantKey}`} className="flex h-8 max-w-[160px] min-w-0 items-center rounded-sm focus-visible:ring-2 focus-visible:ring-[#0058cc] focus-visible:outline-none">
      {failed ? (
        <span className="truncate text-base font-semibold text-gray-900">{name}</span>
      ) : (
        // A user upload, PNG or SVG: drawn as is, never through the image optimizer.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={tenantKey}
          src={`${config.dmUrl()}/api/core/orgs/${encodeURIComponent(tenantKey)}/logo/`}
          alt={name}
          className="h-full w-auto max-w-full object-contain object-left"
          onError={() => setFailed(true)}
        />
      )}
    </Link>
  );
}
