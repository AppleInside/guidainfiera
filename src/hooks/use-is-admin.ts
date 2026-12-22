'use client';

import { useEffect, useState } from 'react';
import { useUser } from '@/lib/auth';

// One check per signed-in user, shared by every component that asks.
const cache = new Map<string, Promise<boolean>>();

function checkAdmin(userId: string): Promise<boolean> {
  let pending = cache.get(userId);
  if (!pending) {
    pending = fetch('/api/admin/me', { credentials: 'same-origin', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { admin: false }))
      .then((body: { admin?: boolean }) => body.admin === true)
      .catch(() => { cache.delete(userId); return false; });
    cache.set(userId, pending);
  }
  return pending;
}

/** True only when the server confirms the signed-in user is the administrator. */
export function useIsAdmin(): boolean {
  const { user } = useUser();
  const userId = user?.id;
  const [admin, setAdmin] = useState<{ userId: string; value: boolean } | null>(null);
  useEffect(() => {
    if (!userId) return;
    let active = true;
    void checkAdmin(userId).then((value) => { if (active) setAdmin({ userId, value }); });
    return () => { active = false; };
  }, [userId]);
  return Boolean(userId && admin?.userId === userId && admin.value);
}
