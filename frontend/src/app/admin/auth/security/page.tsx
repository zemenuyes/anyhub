import type { Metadata } from 'next';
import { ConsoleLogin } from '@/components/admin/consoles/ConsoleLogin';
import { ADMIN_CONSOLES } from '@/lib/admin/consoles';

export const metadata: Metadata = { title: ADMIN_CONSOLES.security.title, description: ADMIN_CONSOLES.security.description };
export default function SecurityLoginPage() { return <ConsoleLogin consoleId="security" />; }
