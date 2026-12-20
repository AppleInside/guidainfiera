'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, MessageCircle, QrCode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { publicAppUrl } from '@/lib/sharing-footer';
import { appWhatsAppShareUrl } from '@/lib/app-sharing';
import { trackShare } from '@/lib/usage-tracking';
import './app-qr-dialog.css';

export function AppQrDialog({
  open,
  onOpenChange,
  onCloseFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseFocus: () => void;
}) {
  const [showQr, setShowQr] = useState(false);
  useEffect(() => { if (!open) setShowQr(false); }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="app-qr-dialog"
        data-testid="dialog-share-app"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onCloseFocus();
        }}
      >
        <DialogTitle className="app-qr-title">Condividi l’app</DialogTitle>
        <DialogDescription className="app-qr-description">
          {showQr
            ? 'Fai inquadrare questo QR code con la fotocamera di un altro telefono per aprire la guida.'
            : 'Scegli come far conoscere la guida ai tuoi amici.'}
        </DialogDescription>
        {showQr ? (
          <>
        <div className="app-qr-code" data-testid="app-share-qr">
          <QRCodeSVG
            value={`${publicAppUrl}?utm_source=qr&utm_campaign=app`}
            size={280}
            level="M"
            marginSize={4}
            bgColor="#FFFFFF"
            fgColor="#000000"
            title="Apri Guida ai Vignaioli in Fiera"
          />
        </div>
        <a className="app-qr-link" href={publicAppUrl} target="_blank" rel="noopener noreferrer">
          {publicAppUrl.replace('https://', '')}
        </a>
        <button className="app-share-back" type="button" onClick={() => setShowQr(false)}>
          <ArrowLeft size={18} aria-hidden="true" /> Altre opzioni
        </button>
          </>
        ) : (
          <div className="app-share-options">
            <a
              className="app-share-option app-share-whatsapp"
              href={appWhatsAppShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="share-app-whatsapp"
              onClick={() => { trackShare('app_whatsapp'); onOpenChange(false); }}
            >
              <MessageCircle size={24} aria-hidden="true" />
              <span>WhatsApp<small>Invia una presentazione e il link</small></span>
            </a>
            <button className="app-share-option" type="button" data-testid="share-app-qr" onClick={() => { trackShare('app_qr'); setShowQr(true); }}>
              <QrCode size={24} aria-hidden="true" />
              <span>QR code<small>Mostralo a chi è vicino a te</small></span>
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
