import { publicAppUrl } from './sharing-footer.ts';

export const appShareMessage = [
  'Vai in fiera? Prova Guida ai Vignaioli in Fiera!',
  '',
  'Cerca vini e vignaioli, trova padiglione e stand e salva preferiti, banchi visitati e vini assaggiati per organizzare la tua visita.',
  '',
  'È una guida indipendente e non ufficiale.',
  'Scoprila qui:',
  `${publicAppUrl}?utm_source=whatsapp&utm_campaign=app`,
].join('\n');

export const appWhatsAppShareUrl = `https://wa.me/?text=${encodeURIComponent(appShareMessage)}`;
