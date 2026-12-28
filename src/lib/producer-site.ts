export type ProducerLink = { href: string; kind: 'site' | 'email' };

const hostPattern = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;
const emailPattern = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

// Il campo "site" del catalogo è compilato a mano dai vignaioli: può mancare lo
// schema (www.esempio.it), contenere un'email, refusi o un segnaposto ("no", "--").
// Restituisce un link sicuro da aprire, oppure null se non c'è nulla di utilizzabile.
export function producerLink(raw: string | undefined): ProducerLink | null {
  const value = (raw ?? '').trim();
  if (!value) return null;
  if (emailPattern.test(value)) return { href: `mailto:${value}`, kind: 'email' };

  const address = value
    .split(/\s+-\s+/)[0]                    // due siti nello stesso campo: vale il primo
    .replace(/^.*https?:?\/\/+/i, '')       // schema assente, scritto male o ripetuto
    .replace(/^www\s+/i, 'www.')
    .replace(/\s+/g, '')
    .replace(/,(?=[a-z]{2,}$)/i, '.');
  try {
    const url = new URL(`${/^http:\/\//i.test(value) ? 'http' : 'https'}://${address}`);
    return hostPattern.test(url.hostname) ? { href: url.href, kind: 'site' } : null;
  } catch {
    return null;
  }
}
