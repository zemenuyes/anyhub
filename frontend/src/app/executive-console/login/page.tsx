import { redirect } from 'next/navigation';
import { ADMIN_CONSOLES } from '@/lib/admin/consoles';

/** Legacy entrypoint — consolidated into the canonical console login route. */
export default function ExecutiveConsoleLoginLegacyRoute() {
  redirect(ADMIN_CONSOLES.executive.loginPath);
}
