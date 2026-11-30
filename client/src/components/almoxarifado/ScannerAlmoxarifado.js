import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import jsQR from 'jsqr';
import { toast } from 'react-toastify';
import AlmoxPageHeader from './AlmoxPageHeader';
import { FiCamera, FiCopy, FiRefreshCw, FiAlertTriangle } from 'react-icons/fi';
import { parseQrDestino, corrigirCaixaDoLink } from '../../utils/scannerDestino';
import './Almoxarifado.css';

const INTERVALO_LEITURA_MS = 150; // throttle do loop de decodificacao

// Etapa 279 (RN-279.04): o leitor USB mandou o link com as letras trocadas e a tela abriu corrigida.
const AVISO_CAIXA = {
  INVERTIDA: 'O leitor mandou o link com as letras invertidas (Caps Lock ligado?) e ele foi corrigido. Desligue o Caps Lock.',
  MAIUSCULAS: 'O leitor mandou o link todo em maiúsculas (Caps Lock ligado ou leitor configurado assim). A tela abriu, mas confira o lote, a série ou o código, que podem não bater.',
};

// Etapa 279 (RN-279.02): no aparelho de toque (celular) o foco abriria o teclado por cima da camera (B1662).
const ehAparelhoDeToque = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

/**
 * Scanner de QR pela camera (Etapa 15). 100% client: os QRs das etiquetas (6c)
 * codificam URLs do proprio sistema — ler = navegar. Quem decide o destino e a
 * funcao pura parseQrDestino (RN-01): conteudo fora de /almoxarifado NUNCA navega,
 * e exibido com opcao de copiar.
 */
const ScannerAlmoxarifado = () => {
  const navigate = useNavigate();
  // pedindo (permissao) → lendo (loop) → lido (conteudo nao navegavel) | erro (sem camera)
  const [estado, setEstado] = useState('pedindo');
  const [conteudoLido, setConteudoLido] = useState('');
  const [colado, setColado] = useState('');
  const leitorRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const ultimaLeituraRef = useRef(0);
  // Etapa 279 (Fase 5): cada pedido de camera tem um numero; parar a camera invalida os pedidos pendentes. Com o
  // campo do leitor sempre visivel, uma leitura pode chegar com a permissao da camera ainda pendente — sem isto,
  // a permissao chegando depois ligava a camera e trocava o painel da leitura por "Lendo…" (ou por "Camera
  // indisponivel"), e um segundo pedido ("Ler outro") deixava o primeiro stream ligado ao sair da tela.
  const geracaoRef = useRef(0);

  const pararStream = useCallback(() => {
    geracaoRef.current += 1;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  // RN-279.02: o leitor USB "digita" onde estiver o foco — o campo dele o recebe (fora do celular)
  const focarLeitor = useCallback(() => {
    if (leitorRef.current && !ehAparelhoDeToque()) leitorRef.current.focus();
  }, []);

  // RN-07: a camera e o leitor USB passam pelo MESMO tratamento — RN-01 e a correcao de caixa (RN-279.04)
  const tratarTexto = useCallback((texto) => {
    const corrigido = corrigirCaixaDoLink(texto);
    const destino = parseQrDestino(corrigido ? corrigido.link : texto);
    pararStream();
    if (navigator.vibrate) navigator.vibrate(80);
    if (destino) {
      if (corrigido) toast.warning(AVISO_CAIXA[corrigido.forma]);
      navigate(destino);
      return;
    }
    // RN-01: conteudo que nao e do modulo e exibido, nunca navegado
    setConteudoLido(texto);
    setEstado('lido');
    focarLeitor();
  }, [navigate, pararStream, focarLeitor]);

  const iniciarCamera = useCallback(async () => {
    setConteudoLido('');
    focarLeitor(); // RN-279.02: ao abrir a tela; e "Ler outro" e "tente de novo" levam o foco ao botao; o Enter do leitor o apertaria
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setEstado('erro');
      return;
    }
    pararStream(); // um pedido por vez: o anterior (pendente ou ligado) e encerrado
    const minha = geracaoRef.current;
    setEstado('pedindo');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      if (minha !== geracaoRef.current) {
        // a leitura (ou a saida da tela, ou outro pedido) chegou antes da permissao: desliga e nao mexe na tela
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        // usuario saiu da tela antes da permissao chegar
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        return;
      }
      video.srcObject = stream;
      await video.play();
      if (minha !== geracaoRef.current) return; // parada durante o play: pararStream ja desligou o stream
      setEstado('lendo');

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const passo = (agora) => {
        if (!streamRef.current) return;
        if (agora - ultimaLeituraRef.current >= INTERVALO_LEITURA_MS) {
          ultimaLeituraRef.current = agora;
          if (video.readyState >= 2 && video.videoWidth > 0) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imageData.data, canvas.width, canvas.height);
            if (code && code.data) {
              tratarTexto(code.data);
              return;
            }
          }
        }
        rafRef.current = requestAnimationFrame(passo);
      };
      rafRef.current = requestAnimationFrame(passo);
    } catch (err) {
      if (minha !== geracaoRef.current) return; // pedido ja encerrado: a recusa nao troca o painel da leitura
      pararStream();
      setEstado('erro');
    }
  }, [pararStream, tratarTexto, focarLeitor]);

  useEffect(() => {
    iniciarCamera();
    return pararStream; // cleanup do stream no unmount
  }, [iniciarCamera, pararStream]);

  // O leitor digita rapido e da Enter na mesma rajada: le o valor do proprio campo, nao do estado.
  const abrirColado = (e) => {
    e.preventDefault();
    const texto = ((leitorRef.current && leitorRef.current.value) || colado).trim();
    if (!texto) return;
    setColado('');
    tratarTexto(texto);
  };

  const copiarConteudo = async () => {
    try {
      await navigator.clipboard.writeText(conteudoLido);
      toast.success('Conteúdo copiado');
    } catch (err) {
      toast.error('Não foi possível copiar — selecione o texto manualmente');
    }
    focarLeitor(); // idem para o "Copiar"
  };

  // RN-279.01: sempre visivel. RN-279.03: `data-sem-maiusculas` — o link nao pode subir (a RN-01 exige
  // /almoxarifado/ minusculo). O id NAO pode casar com as palavras que ja tiram o campo das maiusculas
  // (link, url, site...): o teste prova o `data-sem-maiusculas`, nao uma coincidencia de nome.
  const formLeitor = (
    <form
      onSubmit={abrirColado}
      data-sem-maiusculas
      className="almox-detail-panel"
      style={{ padding: 16, maxWidth: 560, margin: '0 auto 12px' }}
    >
      <label htmlFor="leitor-qr" style={{ display: 'block', fontWeight: 600, marginBottom: 6 }}>
        Leitor de QR
      </label>
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          id="leitor-qr"
          ref={leitorRef}
          type="text"
          className="almox-input"
          style={{ flex: 1 }}
          autoComplete="off"
          placeholder="Leia a etiqueta com o leitor ou cole o link do QR"
          value={colado}
          onChange={(e) => setColado(e.target.value)}
        />
        {/* sem `disabled`: com o botao padrao desabilitado o navegador ignora o Enter (envio implicito) — e o
            Enter e o que o leitor manda; o vazio e barrado em abrirColado */}
        <button type="submit" className="btn-almox-primary">
          Abrir
        </button>
      </div>
      <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-secondary, #666)' }}>
        Leitor USB: é só ler a etiqueta — ele digita aqui e confirma sozinho.
      </p>
    </form>
  );

  return (
    <div className="almox-page">
      <AlmoxPageHeader
        title="Scanner"
        subtitle="Aponte a câmera para o QR de uma etiqueta do almoxarifado"
        breadcrumbs={[{ label: 'Scanner' }]}
      />

      {formLeitor}

      {/* painel da camera fica sempre montado (so escondido) para o videoRef existir
          quando a permissao resolver antes do re-render */}
      <div
        className="almox-detail-panel"
        style={{
          padding: 16,
          display: estado === 'pedindo' || estado === 'lendo' ? 'block' : 'none',
        }}
      >
          <div
            style={{
              position: 'relative',
              maxWidth: 480,
              margin: '0 auto',
              borderRadius: 12,
              overflow: 'hidden',
              background: '#000',
            }}
          >
            <video
              ref={videoRef}
              muted
              playsInline
              style={{ width: '100%', display: 'block', minHeight: 240 }}
            />
            {/* moldura de mira */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: '60%',
                aspectRatio: '1 / 1',
                border: '3px solid rgba(255,255,255,0.85)',
                borderRadius: 16,
                boxShadow: '0 0 0 9999px rgba(0,0,0,0.35)',
                pointerEvents: 'none',
              }}
            />
            {estado === 'pedindo' && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  fontSize: 14,
                }}
              >
                <FiCamera style={{ marginRight: 8 }} /> Aguardando permissão da câmera…
              </div>
            )}
          </div>
          <p style={{ textAlign: 'center', marginTop: 12, color: 'var(--text-secondary, #666)' }}>
            {estado === 'lendo'
              ? 'Lendo… centralize o QR na moldura.'
              : 'Autorize o uso da câmera para começar a ler.'}
          </p>
      </div>

      {estado === 'lido' && (
        <div className="almox-detail-panel" style={{ padding: 16, maxWidth: 560, margin: '0 auto' }}>
          <div className="almox-hint-banner" style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
            <FiAlertTriangle style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              Este QR não é uma etiqueta do almoxarifado — por segurança, o conteúdo é só
              exibido, nunca aberto.
            </span>
          </div>
          <pre
            style={{
              marginTop: 12,
              padding: 12,
              background: 'rgba(0,0,0,0.06)',
              borderRadius: 8,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-all',
              fontSize: 13,
            }}
          >
            {conteudoLido}
          </pre>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button type="button" className="btn-almox-secondary" onClick={copiarConteudo}>
              <FiCopy /> Copiar
            </button>
            <button type="button" className="btn-almox-primary" onClick={iniciarCamera}>
              <FiRefreshCw /> Ler outro
            </button>
          </div>
        </div>
      )}

      {estado === 'erro' && (
        <div className="almox-detail-panel" style={{ padding: 16, maxWidth: 560, margin: '0 auto' }}>
          <div className="almox-empty" style={{ padding: 24, textAlign: 'center' }}>
            <FiCamera size={32} style={{ opacity: 0.5 }} />
            <h3 style={{ margin: '12px 0 4px' }}>Câmera indisponível</h3>
            <p style={{ margin: 0, color: 'var(--text-secondary, #666)' }}>
              O acesso à câmera foi negado ou este aparelho/navegador não oferece câmera.
              Libere a permissão nas configurações do navegador e{' '}
              <button
                type="button"
                className="btn-almox-secondary"
                style={{ verticalAlign: 'baseline' }}
                onClick={iniciarCamera}
              >
                tente de novo
              </button>
              , ou use o campo do leitor acima.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScannerAlmoxarifado;
