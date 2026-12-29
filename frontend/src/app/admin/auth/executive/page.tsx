import type { Metadata } from 'next';
import { ConsoleLogin } from '@/components/admin/consoles/ConsoleLogin';
import { ADMIN_CONSOLES } from '@/lib/admin/consoles';

export const metadata: Metadata = { title: ADMIN_CONSOLES.executive.title, description: ADMIN_CONSOLES.executive.description };
export default function ExecutiveLoginPage() { return <ConsoleLogin consoleId="executive" />; }
