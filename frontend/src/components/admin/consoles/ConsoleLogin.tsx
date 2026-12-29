'use client';

import { AdminPortalLogin } from '@/components/admin/enterprise/AdminPortalLogin';
import { ADMIN_CONSOLES, type AdminConsoleId } from '@/lib/admin/consoles';

export function ConsoleLogin({ consoleId }: { consoleId: AdminConsoleId }) {
  const config = ADMIN_CONSOLES[consoleId];

  return (
    <AdminPortalLogin
      portal={consoleId}
      portalTitle={config.portalTitle}
      portalBadge={config.portalBadge}
      portalTheme={config.portalTheme}
      portalSubtitle={config.portalSubtitle}
      portalDescription={config.portalDescription}
      allowPasswordMfaFallback
    />
  );
}
