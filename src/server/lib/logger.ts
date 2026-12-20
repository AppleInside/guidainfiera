type Fields = Record<string, unknown> | string;
const write = (level: 'info' | 'warn' | 'error') => (a: Fields, b?: string) => {
  const [fields, msg] = typeof a === 'string' ? [{}, a] : [a, b ?? ''];
  console[level](JSON.stringify({ level, msg, ...fields }));
};
export const logger = { info: write('info'), warn: write('warn'), error: write('error') };
