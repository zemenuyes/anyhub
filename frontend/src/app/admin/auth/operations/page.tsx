import type { Metadata } from 'next';
import { ConsoleLogin } from '@/components/admin/consoles/ConsoleLogin';
import { ADMIN_CONSOLES } from '@/lib/admin/consoles';

export const metadata: Metadata = { title: ADMIN_CONSOLES.operations.title, description: ADMIN_CONSOLES.operations.description };
export default function OperationsLoginPage() { return <ConsoleLogin consoleId="operations" />; }
