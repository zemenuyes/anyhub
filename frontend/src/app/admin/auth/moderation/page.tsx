import type { Metadata } from 'next';
import { ConsoleLogin } from '@/components/admin/consoles/ConsoleLogin';
import { ADMIN_CONSOLES } from '@/lib/admin/consoles';

export const metadata: Metadata = { title: ADMIN_CONSOLES.moderation.title, description: ADMIN_CONSOLES.moderation.description };
export default function ModerationLoginPage() { return <ConsoleLogin consoleId="moderation" />; }
