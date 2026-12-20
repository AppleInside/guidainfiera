'use client';

import { useEffect, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

type Platform = 'ios' | 'android' | 'other';
type InstallChoice = { outcome: 'accepted' | 'dismissed'; platform: string };
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<InstallChoice>;
};

const promptStorageKey = 'fivi-pwa-install-prompt-seen-v1';

function hasSeenPrompt(): boolean {
  try {
    if (window.localStorage.getItem(promptStorageKey) === 'yes') return true;
  } catch {
    // Private browsing can disable local storage; use this tab's session instead.
  }
  try {
    return window.sessionStorage.getItem(promptStorageKey) === 'yes';
  } catch {
    return false;
  }
}

function markPromptSeen(): void {
  try {
    window.localStorage.setItem(promptStorageKey, 'yes');
    return;
  } catch {
    // Keep the one-time behavior for the current tab when local storage is unavailable.
  }
  try {
    window.sessionStorage.setItem(promptStorageKey, 'yes');
  } catch {
    // The dialog still closes for the current app session.
  }
}

function isRunningAsInstalledApp(): boolean {
  const safariNavigator = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || safariNavigator.standalone === true;
}

function detectPlatform(): { isMobile: boolean; platform: Platform } {
  const userAgent = window.navigator.userAgent;
  const isAndroid = /Android/i.test(userAgent);
  const isIOS = /iPhone|iPad|iPod/i.test(userAgent)
    || (/Macintosh/i.test(userAgent) && window.navigator.maxTouchPoints > 1);
  const narrowScreen = window.matchMedia('(max-width: 767px)').matches;

  return {
    isMobile: isAndroid || isIOS || narrowScreen,
    platform: isAndroid ? 'android' : isIOS ? 'ios' : 'other',
  };
}

export function PwaInstallPrompt({ enabled = true }: { enabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<Platform>('other');
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    if (isRunningAsInstalledApp() || hasSeenPrompt()) return;

    const detected = detectPlatform();
    if (!detected.isMobile) return;
    setPlatform(detected.platform);

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const onAppInstalled = () => {
      markPromptSeen();
      setInstallPrompt(null);
      setOpen(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (!enabled) {
      setOpen(false);
      return;
    }
    if (isRunningAsInstalledApp() || hasSeenPrompt() || !detectPlatform().isMobile) return;
    const showTimer = window.setTimeout(() => setOpen(true), 450);
    return () => window.clearTimeout(showTimer);
  }, [enabled]);

  const closePrompt = () => {
    markPromptSeen();
    setOpen(false);
  };

  const handleInstall = async () => {
    if (!installPrompt) return;

    try {
      await installPrompt.prompt();
      await installPrompt.userChoice;
      closePrompt();
    } catch {
      setInstallPrompt(null);
    }
  };

  const instructions = platform === 'ios'
    ? 'In Safari: Condividi → Aggiungi alla schermata Home.'
    : platform === 'android' && installPrompt
      ? 'Installa dal pulsante qui sotto. In alternativa: menu ⋮ → Installa app.'
      : platform === 'android'
        ? 'Menu ⋮ del browser → Installa app o Aggiungi a schermata Home.'
        : 'Menu del browser → Aggiungi a schermata Home.';

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) closePrompt();
        else setOpen(true);
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="pwa-install-overlay" />
        <DialogPrimitive.Content
          className="pwa-install-dialog"
          aria-labelledby="pwa-install-title"
          aria-describedby="pwa-install-description"
        >
          <DialogPrimitive.Close className="pwa-install-close" aria-label="Chiudi">
            <X size={17} aria-hidden="true" />
          </DialogPrimitive.Close>
          <DialogPrimitive.Title className="pwa-install-title" id="pwa-install-title">
            Aggiungi alla Home
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="pwa-install-description" id="pwa-install-description">
            {instructions}
          </DialogPrimitive.Description>

          <div className="pwa-install-actions">
            {platform === 'android' && installPrompt ? (
              <button className="pwa-install-primary" type="button" onClick={() => void handleInstall()}>
                Installa app
              </button>
            ) : (
              <button className="pwa-install-primary" type="button" onClick={closePrompt}>
                Ho capito
              </button>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}