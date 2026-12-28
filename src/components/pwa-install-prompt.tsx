'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { runInstallPrompt, useInstallPrompt } from '@/lib/pwa-install';

type Platform = 'ios' | 'android' | 'other';

function detectPlatform(): Platform {
  const userAgent = window.navigator.userAgent;
  if (/Android/i.test(userAgent)) return 'android';
  const isIOS = /iPhone|iPad|iPod/i.test(userAgent)
    || (/Macintosh/i.test(userAgent) && window.navigator.maxTouchPoints > 1);
  return isIOS ? 'ios' : 'other';
}

/** Opened only from "Altro", also by people who had already dismissed the old automatic prompt. */
export function PwaInstallPrompt({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const canPrompt = useInstallPrompt() !== null;
  const platform = detectPlatform();

  const handleInstall = async () => {
    try {
      await runInstallPrompt();
      onOpenChange(false);
    } catch {
      // The browser refused its own prompt: the written instructions stay on screen.
    }
  };

  const instructions = platform === 'ios'
    ? 'In Safari: Condividi → Aggiungi alla schermata Home.'
    : canPrompt
      ? 'Installa dal pulsante qui sotto. In alternativa: menu del browser → Installa app.'
      : platform === 'android'
        ? 'Menu ⋮ del browser → Installa app o Aggiungi a schermata Home.'
        : 'Menu del browser → Aggiungi a schermata Home.';

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={onOpenChange}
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
            {canPrompt ? (
              <button className="pwa-install-primary" type="button" onClick={() => void handleInstall()}>
                Installa app
              </button>
            ) : (
              <button className="pwa-install-primary" type="button" onClick={() => onOpenChange(false)}>
                Ho capito
              </button>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}