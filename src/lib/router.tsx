'use client';

// Piccolo strato di compatibilità: espone le stesse API di wouter usate dall'app
// (Link, useLocation, Redirect) appoggiandosi al router di Next.js.
import NextLink from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { forwardRef, useEffect, type AnchorHTMLAttributes } from 'react';

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { href: string; replace?: boolean };

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link({ href, replace, ...rest }, ref) {
  return <NextLink ref={ref} href={href} replace={replace} {...rest} />;
});

type Navigate = (to: string, options?: { replace?: boolean }) => void;

export function useLocation(): [string, Navigate] {
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const navigate: Navigate = (to, options) => {
    if (options?.replace) router.replace(to);
    else router.push(to);
  };
  return [pathname, navigate];
}

export function Redirect({ to }: { to: string }) {
  const router = useRouter();
  useEffect(() => { router.replace(to); }, [router, to]);
  return null;
}
