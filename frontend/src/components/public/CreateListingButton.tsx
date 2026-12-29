'use client';

import Link from 'next/link';
import { PlusCircle } from 'lucide-react';

interface CreateListingButtonProps {
  label: string;
  onClick?: () => void;
  className?: string;
}

/** Public entry point to the shared sale, rental, and announcement form. */
export function CreateListingButton({ label, onClick, className }: CreateListingButtonProps) {
  return (
    <Link
      href="/seller/product/new"
      onClick={onClick}
      aria-label={label}
      className={className ?? 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl bg-[#1769E0] px-3 py-2 text-xs font-black text-white shadow-md shadow-[#1769E0]/20 transition-colors hover:bg-[#1055BD]'}
    >
      <PlusCircle size={14} aria-hidden="true" />
      <span>{label}</span>
    </Link>
  );
}
