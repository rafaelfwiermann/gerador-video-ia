import { randomBytes } from 'node:crypto';

export const novoId = (prefixo: string): string => `${prefixo}-${randomBytes(4).toString('hex')}`;
