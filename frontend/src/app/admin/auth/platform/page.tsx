import type { Metadata } from 'next';
import { ConsoleLogin } from '@/components/admin/consoles/ConsoleLogin';
import { ADMIN_CONSOLES } from '@/lib/admin/consoles';

export const metadata: Metadata = { title: ADMIN_CONSOLES.platform.title, description: ADMIN_CONSOLES.platform.description };
export default function PlatformLoginPage() { return <ConsoleLogin consoleId="platform" />; }
