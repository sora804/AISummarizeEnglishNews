import type { ReactNode } from "react";

// next/link の代用。useLinkStatus の pending をテストから切り替えられるようにする
export const linkStatus = { pending: false };

export function MockLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} className={className}>
      {children}
    </a>
  );
}

export function useMockLinkStatus() {
  return { pending: linkStatus.pending };
}
