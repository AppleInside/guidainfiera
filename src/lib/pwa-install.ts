'use client';

import { useSyncExternalStore } from 'react';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

// The browser offers installation once, early on: keep the event until "Altro" asks for it.
let promptEvent: InstallPromptEvent | null = null;
let installedNow = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    promptEvent = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    installedNow = true;
    promptEvent = null;
    notify();
  });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

function isRunningAsInstalledApp(): boolean {
  const safariNavigator = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || safariNavigator.standalone === true;
}

export const useInstallPrompt = () => useSyncExternalStore(subscribe, () => promptEvent, () => null);
export const useIsInstalled = () =>
  useSyncExternalStore(subscribe, () => installedNow || isRunningAsInstalledApp(), () => false);

export async function runInstallPrompt(): Promise<void> {
  const event = promptEvent;
  if (!event) return;
  // Each event can be used only once.
  promptEvent = null;
  notify();
  await event.prompt();
  await event.userChoice;
}
