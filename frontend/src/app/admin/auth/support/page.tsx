import type { Metadata } from 'next';
import { ConsoleLogin } from '@/components/admin/consoles/ConsoleLogin';
import { ADMIN_CONSOLES } from '@/lib/admin/consoles';

export const metadata: Metadata = { title: ADMIN_CONSOLES.support.title, description: ADMIN_CONSOLES.support.description };
export default function SupportLoginPage() { return <ConsoleLogin consoleId="support" />; }
