/** WAV mono de 16 bits feito em código, e a duração de um WAV. */
export const TAXA = 24_000;

export function onda(duracao: number, amostra: (t: number) => number): Int16Array {
  return Int16Array.from({ length: Math.round(duracao * TAXA) }, (_, i) =>
    Math.round(Math.max(-1, Math.min(1, amostra(i / TAXA))) * 32_767),
  );
}

export function wav(amostras: Int16Array): Buffer {
  const dados = Buffer.from(amostras.buffer, amostras.byteOffset, amostras.byteLength);
  const c = Buffer.alloc(44);
  c.write('RIFF', 0);
  c.writeUInt32LE(36 + dados.length, 4);
  c.write('WAVEfmt ', 8);
  c.writeUInt32LE(16, 16);
  c.writeUInt16LE(1, 20);
  c.writeUInt16LE(1, 22);
  c.writeUInt32LE(TAXA, 24);
  c.writeUInt32LE(TAXA * 2, 28);
  c.writeUInt16LE(2, 32);
  c.writeUInt16LE(16, 34);
  c.write('data', 36);
  c.writeUInt32LE(dados.length, 40);
  return Buffer.concat([c, dados]);
}

/** Duração em segundos, lida do próprio arquivo. Devolve null se não for um WAV inteiro. */
export function duracaoDoWav(b: Buffer): number | null {
  if (b.length < 12 || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WAVE') return null;
  let bytesPorSegundo = 0;
  for (let p = 12; p + 8 <= b.length; ) {
    const tipo = b.toString('latin1', p, p + 4);
    const tamanho = b.readUInt32LE(p + 4);
    if (tipo === 'fmt ' && p + 20 <= b.length) bytesPorSegundo = b.readUInt32LE(p + 16);
    if (tipo === 'data') return bytesPorSegundo ? Math.min(tamanho, b.length - p - 8) / bytesPorSegundo : null;
    p += 8 + tamanho + (tamanho % 2);
  }
  return null;
}
