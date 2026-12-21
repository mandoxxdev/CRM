/**
 * Multer em memoria com teto para o ENVIO INTEIRO, alem do teto por arquivo: os arquivos do envio ficam na memoria ate serem gravados.
 * A conta e feita enquanto os bytes chegam, entao vale tambem para o pedido que nao declara o tamanho.
 */
class MemoriaComTeto {
  constructor(maxTotal) { this.maxTotal = maxTotal; }

  _handleFile(req, file, cb) {
    const partes = []; let tamanho = 0; let acabou = false;
    const fim = (e, info) => { if (!acabou) { acabou = true; cb(e, info); } };
    file.stream.on('data', (p) => {
      if (acabou) return;
      req.bytesDoEnvio = (req.bytesDoEnvio || 0) + p.length;
      tamanho += p.length;
      if (req.bytesDoEnvio > this.maxTotal) { partes.length = 0; return fim(Object.assign(new Error('envio grande demais'), { code: 'LIMIT_TOTAL' })); }
      partes.push(p);
      return undefined;
    });
    file.stream.on('error', fim);
    file.stream.on('end', () => fim(null, { buffer: Buffer.concat(partes, tamanho), size: tamanho }));
  }

  _removeFile(req, file, cb) { delete file.buffer; cb(null); }
}

module.exports = { MemoriaComTeto };
