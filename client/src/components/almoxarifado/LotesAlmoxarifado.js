import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { FiRefreshCw, FiSliders, FiUnlock, FiUpload, FiLock, FiTag, FiCalendar } from 'react-icons/fi';
import { SkeletonTable } from '../SkeletonLoader';
import { useAlmoxPermissoes } from '../../hooks/useAlmoxPermissoes';
import EtiquetasPdfModal from './EtiquetasPdfModal';
import { montarEtiquetaLote, montarEtiquetaSerie } from '../../utils/etiquetasPdf';
// O certificado do lote vai para o MESMO diretório servido das fotos de material
// (`uploads/almoxarifado`), então o resolvedor de URL é o mesmo — o nome do helper fala em foto
// por origem histórica, não por restrição. Antes do review final da Etapa 6 o certificado era
// gravado e nunca visualizável: a tela só o lia como booleano ("Certificado anexado").
import { resolveMaterialPhotoUrl } from '../../utils/resolveMaterialPhotoUrl';
import { formatarInstanteDoBanco } from '../../utils/dataLocal';
import { numeroPtBr } from './quantidadeDoMovimento'; // Etapa 298 (RN-298.04, B1702): a fracao com virgula
import './Almoxarifado.css';

/**
 * Tela de lotes (Etapa 6 — Task 9, nasceu do review da Task 8).
 *
 * A Etapa 6 entregou o motor inteiro do ciclo de vida do lote — status, vencimento, certificado —
 * mas só por API. Três rotas ficaram sem consumidor: `PUT /lotes/:id/status`,
 * `PUT /lotes/:id/liberar-vencimento` e `POST /lotes/:id/certificado`. O caso que torna isso
 * urgente: com `controle_certificado` ligado no material, o lote nasce BLOQUEADO e só o POST de
 * certificado o libera. Sem esta tela, ligar a flag inutilizava o material pela interface — só
 * um desenvolvedor destravava, por API direta.
 *
 * Escolher o material primeiro, depois listar os lotes dele (o GET é por material) — mesma
 * forma de filtro que Reservas/Inspeções já usam.
 *
 * `vencido` é SEMPRE derivado de `data_validade` no servidor (lotService.isVencido). A liberação
 * de vencimento NÃO apaga esse fato — só registra que alguém assumiu a responsabilidade de usar
 * um lote vencido, com justificativa auditada. Por isso um lote pode estar `vencido: true` e
 * `vencimento_liberado: true` ao mesmo tempo, e a tela precisa mostrar os dois estados como
 * coisas DIFERENTES (badge e cor diferentes) — tratar como a mesma coisa esconderia por que um
 * lote vencido sai para consumo e outro não.
 *
 * Lote não elegível (bloqueado, reprovado, vencido sem liberação) continua na lista — o servidor
 * já manda em ordem FEFO com os não elegíveis no fim, e esconder faria o operador procurar um
 * lote que o sistema decidiu não mostrar. A tela NÃO reordena o que a API devolveu.
 *
 * Task 10 (Etapa 6b) acrescenta a aba Séries: rastreabilidade por número de série
 * (`GET /materiais/:id/series`) e bloqueio/desbloqueio avulso, com justificativa obrigatória
 * (`PUT /series/:id/status` — só aceita as transições EM_ESTOQUE<->BLOQUEADA, o servidor recusa
 * o resto). O efeito de carga das séries segue o mesmo molde do de lotes (guarda `cancelado`),
 * mas só dispara com a aba Séries selecionada — trocar de aba antes da resposta chegar precisa
 * descartá-la, senão a resposta atrasada da aba anterior pinta a aba atual.
 *
 * Etapa 6c — Task 4: esta tela é o DESTINO dos QRs que `utils/etiquetasPdf.js` (Tasks 1-3)
 * codifica nas etiquetas de lote/série — `?material_id=X&aba=LOTES&lote=C` /
 * `?material_id=X&aba=SERIES&serie=N`. `materialId`/`aba` nascem por lazy-init dos
 * searchParams (molde de `ConfiguracoesAlmoxarifado.js`), e `destaque` (também lazy-init, mas
 * NUNCA reavaliado depois — é um estado "one-shot" da visita) pinta a linha que o QR apontou, pra
 * quem escaneou a etiqueta cair direto no item físico que tem na mão, não numa lista genérica.
 * Os botões de etiqueta (por linha e o bulk "Etiquetas das séries em estoque") reaproveitam o
 * `EtiquetasPdfModal` (Task 3) — esta tela só monta os descritores, quem desenha o PDF é o modal.
 */

const STATUS_LOTE = [
  { value: 'ATIVO', label: 'Ativo', cls: 'ok' },
  { value: 'BLOQUEADO', label: 'Bloqueado', cls: 'baixo' },
  { value: 'REPROVADO', label: 'Reprovado', cls: 'critico' },
];

const statusInfo = (s) => STATUS_LOTE.find((x) => x.value === s) || { label: s || '—', cls: 'vazio' };

// Sugestão ao abrir o modal: ATIVO<->BLOQUEADO alterna (ações mais comuns), REPROVADO sugere
// reativar. O operador troca livremente — isto só evita que "Confirmar" fique habilitado com o
// próprio status atual selecionado por acidente.
const proximoStatusSugerido = (atual) => (atual === 'ATIVO' ? 'BLOQUEADO' : 'ATIVO');

// `status_motivo` é texto livre gravado por receiptService ao criar o lote sem certificado
// ('Certificado do fornecedor nao anexado') — é o único sinal que a tela tem de que ESTE
// bloqueio é por falta de certificado (ver lotService.liberarBloqueioPorCertificado no servidor,
// que casa a mesma substring no WHERE).
/**
 * Etapa 220 (RN-220.12, B1465): liberar o lote (status, vencimento, certificado) reserva as pecas dele para quem esperava o
 * material; a resposta diz quanto (`reservado_para_quem_esperava`). Nada reservado (ou resposta antiga) -> nenhum aviso.
 */
export const textoReservaDaLiberacao = (data) => {
  const r = data && data.reservado_para_quem_esperava;
  if (!r || !(Number(r.quantidade) > 0)) return null;
  return `${numeroPtBr(r.quantidade)}${r.unidade ? ` ${r.unidade}` : ''} reservado(s) para quem esperava este material (${r.requisicoes} requisição(ões)).`;
};
const avisarReservaDaLiberacao = (data) => {
  const t = textoReservaDaLiberacao(data);
  if (t) toast.info(t);
};

const bloqueadoPorCertificado = (l) => l.status === 'BLOQUEADO' && /certificado/i.test(l.status_motivo || '');

// Etapa 191 (Fase 5, F5): data que nao parseia (lixo do recebimento, ex.: '31/03/2027') aparece como foi gravada — e justamente
// o lote que precisa de "Corrigir validade"; antes virava "Invalid Date" na coluna e no modal.
const formatData = (d) => {
  if (!d) return null;
  const dt = new Date(`${String(d).slice(0, 10)}T12:00:00`);
  return Number.isNaN(dt.getTime()) ? String(d) : dt.toLocaleDateString('pt-BR');
};

// Badges da aba Séries — molde de STATUS_LOTE/statusInfo acima. EM_ESTOQUE e BLOQUEADA são as
// únicas duas transições que `mudarStatusSerie` (servidor) aceita; ENTREGUE/SUCATEADA/ESTORNADA
// são estados terminais desta tela — só aparecem para leitura, sem ação de status.
const STATUS_SERIE_INFO = {
  EM_ESTOQUE: { label: 'Em estoque', cls: 'ok' },
  BLOQUEADA: { label: 'Bloqueada', cls: 'critico' },
  ENTREGUE: { label: 'Entregue', cls: 'concluido' },
  SUCATEADA: { label: 'Sucateada', cls: 'cancelado' },
  ESTORNADA: { label: 'Estornada', cls: 'cancelado' },
  // Etapa 61 (RN-06): série dada como ausente na regularização — não é presente.
  BAIXADA: { label: 'Baixada', cls: 'cancelado' },
};

// Etapa 61 (RN-06): presentes = EM_ESTOQUE + BLOQUEADA (a mesma régua de `contarPresentes` no
// servidor). Os limites espelham `regularizarSeries`: cadastrar até floor(físico − presentes),
// baixar até ceil(presentes − físico). O servidor recalcula e é quem decide.
const STATUS_PRESENTES = ['EM_ESTOQUE', 'BLOQUEADA'];
const JUSTIFICATIVA_REGULARIZAR_MIN = 5;
const numerosDigitados = (texto) => [...new Set(String(texto || '').split('\n').map((l) => l.trim()).filter(Boolean))];

const serieStatusInfo = (s) => STATUS_SERIE_INFO[s] || { label: s || '—', cls: 'vazio' };

const LotesAlmoxarifado = () => {
  const { bloquearSeNaoPode, pode } = useAlmoxPermissoes();
  const [searchParams] = useSearchParams();

  const [materiais, setMateriais] = useState([]);
  const [materialId, setMaterialId] = useState(() => searchParams.get('material_id') || '');
  const [aba, setAba] = useState(() => (searchParams.get('aba') === 'SERIES' ? 'SERIES' : 'LOTES'));
  // One-shot: lido só na primeira renderização (o QR trouxe o operador até aqui) — trocar de
  // material/aba depois não deve "perseguir" um destaque velho de outra visita. Guarda também o
  // materialId de origem: código de lote/série é texto livre do operador e o UNIQUE é por
  // material (material_id, codigo/numero), então dois materiais podem ter o MESMO código — sem
  // travar o destaque ao material que o QR apontou, trocar de material no select depois de
  // entrar pelo QR podia reacender o destaque numa linha coincidente de OUTRO material.
  const [destaque] = useState(() => ({
    materialId: searchParams.get('material_id') || '',
    lote: searchParams.get('lote') || '',
    serie: searchParams.get('serie') || '',
  }));
  const [etiquetas, setEtiquetas] = useState(null);
  const [series, setSeries] = useState([]);
  const [serieStatusTarget, setSerieStatusTarget] = useState(null);
  const [serieStatusJustificativa, setSerieStatusJustificativa] = useState('');
  const [serieStatusSaving, setSerieStatusSaving] = useState(false);
  const [lotes, setLotes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingSeries, setLoadingSeries] = useState(false);

  const [statusTarget, setStatusTarget] = useState(null);
  const [statusForm, setStatusForm] = useState({ status: '', justificativa: '' });
  const [statusSaving, setStatusSaving] = useState(false);

  const [vencimentoTarget, setVencimentoTarget] = useState(null);
  const [vencimentoJustificativa, setVencimentoJustificativa] = useState('');
  const [vencimentoSaving, setVencimentoSaving] = useState(false);

  // Etapa 191 (RN-191.13): corrigir a validade de um lote que ja tem saldo.
  const [validadeTarget, setValidadeTarget] = useState(null);
  const [validadeNova, setValidadeNova] = useState('');
  const [validadeJustificativa, setValidadeJustificativa] = useState('');
  const [validadeSaving, setValidadeSaving] = useState(false);

  const [certificadoTarget, setCertificadoTarget] = useState(null);
  const [certificadoArquivo, setCertificadoArquivo] = useState(null);
  const [certificadoSaving, setCertificadoSaving] = useState(false);

  useEffect(() => {
    api.get('/almoxarifado/materiais')
      .then((res) => setMateriais(res.data || []))
      .catch(() => setMateriais([]));
  }, []);

  // `reloadToken` é o gatilho de "recarregar de novo com o mesmo materialId" (botão Atualizar e
  // depois de cada ação bem-sucedida) — `materialId` sozinho não muda quando o operador clica
  // Atualizar no mesmo material, então não dispararia o efeito.
  const [reloadToken, setReloadToken] = useState(0);
  const loadLotes = useCallback(() => setReloadToken((t) => t + 1), []);

  // Fix round 1 (review da Task 9): troca rápida de material podia deixar a resposta de um GET
  // anterior (ainda em voo) sobrescrever a lista depois que o operador já tinha escolhido outro
  // material — mesmo problema que o `useEffect` de lotes de `MovimentacoesAlmoxarifado.js` já
  // resolve com a flag `cancelado`. Aqui a guarda também cobre o próprio "Atualizar": clicar duas
  // vezes rápido não deixa a primeira resposta pisar na segunda.
  useEffect(() => {
    if (!materialId) { setLotes([]); return undefined; }
    let cancelado = false;
    setLoading(true);
    api.get(`/almoxarifado/materiais/${materialId}/lotes`)
      .then((res) => { if (!cancelado) setLotes(res.data || []); })
      .catch(() => { if (!cancelado) toast.error('Erro ao carregar lotes do material'); })
      .finally(() => { if (!cancelado) setLoading(false); });
    return () => { cancelado = true; };
  }, [materialId, reloadToken]);

  // Etapa 50 (C71): o resumo físico × atribuído, com a MESMA guarda `cancelado` e o mesmo
  // `reloadToken`. Falha aqui não derruba a tabela nem dispara o toast dos lotes — o bloco só some.
  const [resumoLotes, setResumoLotes] = useState(null);
  useEffect(() => {
    if (!materialId) { setResumoLotes(null); return undefined; }
    let cancelado = false;
    // Fase 5 (M3): zera antes do GET - senao, na troca de material, o bloco mostra o valor do
    // material ANTERIOR com a unidade do novo enquanto a resposta nao chega.
    setResumoLotes(null);
    api.get(`/almoxarifado/materiais/${materialId}/lotes/resumo`)
      .then((res) => { if (!cancelado) setResumoLotes(res.data || null); })
      .catch(() => { if (!cancelado) setResumoLotes(null); });
    return () => { cancelado = true; };
  }, [materialId, reloadToken]);

  // Mesmo molde do efeito de lotes acima, mas só dispara com a aba Séries selecionada — trocar
  // de aba (ou de material) antes da resposta chegar tem de descartá-la pela mesma guarda
  // `cancelado`, senão a resposta atrasada de uma visita anterior pinta a aba/material atual.
  useEffect(() => {
    if (!materialId || aba !== 'SERIES') return undefined;
    let cancelado = false;
    setLoadingSeries(true);
    api.get(`/almoxarifado/materiais/${materialId}/series`)
      .then((res) => { if (!cancelado) setSeries(res.data || []); })
      .catch(() => { if (!cancelado) toast.error('Erro ao carregar séries do material'); })
      .finally(() => { if (!cancelado) setLoadingSeries(false); });
    return () => { cancelado = true; };
  }, [materialId, aba, reloadToken]);

  // Etapa 61 (RN-06): o material vem do GET por id (a lista do select é carregada uma vez só e
  // envelhece; aqui o físico e `controle_serie` são relidos a cada Atualizar/ação). Mesma guarda
  // `cancelado`. Falha = sem aviso (não inventa divergência).
  const [materialSerie, setMaterialSerie] = useState(null);
  const [regCadastrar, setRegCadastrar] = useState('');
  const [regBaixar, setRegBaixar] = useState([]);
  const [regJustificativa, setRegJustificativa] = useState('');
  const [regSaving, setRegSaving] = useState(false);
  const [regErro, setRegErro] = useState('');
  // Fase 5 (review da Etapa 61): lote opcional das series cadastradas — material com lote e serie
  // ficava num beco (a entrega filtra pelo lote e a serie sem lote nunca aparecia). Vazio = sem lote.
  const [regLoteId, setRegLoteId] = useState('');
  useEffect(() => {
    setMaterialSerie(null);
    setRegCadastrar('');
    setRegLoteId('');
    setRegBaixar([]);
    setRegJustificativa('');
    setRegErro('');
    if (!materialId || aba !== 'SERIES') return undefined;
    let cancelado = false;
    api.get(`/almoxarifado/materiais/${materialId}`)
      .then((res) => { if (!cancelado) setMaterialSerie(res.data && !Array.isArray(res.data) ? res.data : null); })
      .catch(() => { if (!cancelado) setMaterialSerie(null); });
    return () => { cancelado = true; };
  }, [materialId, aba, reloadToken]);

  const seriesPresentes = series.filter((s) => STATUS_PRESENTES.includes(s.status));
  const fisicoSerie = Number(materialSerie?.quantidade_atual) || 0;
  const divergenciaSerie = !!materialSerie && Number(materialSerie.controle_serie) === 1
    && String(materialSerie.id) === String(materialId) && !loadingSeries
    && Math.abs(seriesPresentes.length - fisicoSerie) > 1e-9;
  const maxCadastrar = Math.max(0, Math.floor(fisicoSerie - seriesPresentes.length + 1e-9));
  // Fase 5: floor nos dois sentidos, como o servidor (ceil deixava baixar 1 com fisico 2,5 e 3
  // presentes e criava a divergencia inversa).
  const maxBaixar = Math.max(0, Math.floor(seriesPresentes.length - fisicoSerie + 1e-9));
  const numerosACadastrar = numerosDigitados(regCadastrar);
  const regQtd = maxCadastrar > 0 ? numerosACadastrar.length : regBaixar.length;
  const regMax = maxCadastrar > 0 ? maxCadastrar : maxBaixar;
  const regJustificativaOk = regJustificativa.trim().length >= JUSTIFICATIVA_REGULARIZAR_MIN;
  const podeRegularizar = regQtd > 0 && regQtd <= regMax && regJustificativaOk && !regSaving;

  const alternarBaixa = (id) => setRegBaixar((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const regularizarSeries = async () => {
    if (!podeRegularizar) return;
    setRegSaving(true);
    setRegErro('');
    try {
      const body = { justificativa: regJustificativa.trim() };
      if (maxCadastrar > 0) {
        body.cadastrar = numerosACadastrar;
        if (regLoteId) body.lote_id = Number(regLoteId);
      }
      else body.baixar = regBaixar.map(Number);
      await api.post(`/almoxarifado/materiais/${materialId}/series/regularizar`, body);
      toast.success('Séries regularizadas!');
      loadLotes();
    } catch (err) {
      setRegErro(err.response?.data?.error || 'Erro ao regularizar as séries');
    } finally {
      setRegSaving(false);
    }
  };

  const materialSelecionado = materiais.find((m) => m.id === parseInt(materialId, 10));

  const abrirStatus = (l) => {
    setStatusTarget(l);
    setStatusForm({ status: proximoStatusSugerido(l.status), justificativa: '' });
  };

  const confirmarStatus = async () => {
    setStatusSaving(true);
    try {
      const r = await api.put(`/almoxarifado/lotes/${statusTarget.id}/status`, {
        status: statusForm.status,
        justificativa: statusForm.justificativa.trim(),
      });
      toast.success('Status do lote atualizado!');
      avisarReservaDaLiberacao(r?.data);
      setStatusTarget(null);
      loadLotes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao mudar status do lote');
    } finally {
      setStatusSaving(false);
    }
  };

  const abrirVencimento = (l) => {
    setVencimentoTarget(l);
    setVencimentoJustificativa('');
  };

  const confirmarVencimento = async () => {
    setVencimentoSaving(true);
    try {
      const r = await api.put(`/almoxarifado/lotes/${vencimentoTarget.id}/liberar-vencimento`, {
        justificativa: vencimentoJustificativa.trim(),
      });
      toast.success('Vencimento liberado para consumo!');
      avisarReservaDaLiberacao(r?.data);
      setVencimentoTarget(null);
      loadLotes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao liberar vencimento do lote');
    } finally {
      setVencimentoSaving(false);
    }
  };

  const abrirValidade = (l) => {
    setValidadeTarget(l);
    setValidadeNova('');
    setValidadeJustificativa('');
  };

  // `validade_vista` e a validade do lote COMO A LISTA CARREGOU — e ela que deixa o servidor
  // detectar a correcao feita por outra aba (409 MUDOU). Os avisos e os erros vem prontos do
  // servidor; no erro o modal fica aberto com o que foi digitado.
  const confirmarValidade = async () => {
    if (!validadeNova || !validadeJustificativa.trim()) return;
    setValidadeSaving(true);
    try {
      const r = await api.put(`/almoxarifado/lotes/${validadeTarget.id}/validade`, {
        data_validade: validadeNova,
        validade_vista: validadeTarget.data_validade ? String(validadeTarget.data_validade).slice(0, 10) : null,
        justificativa: validadeJustificativa.trim(),
      });
      toast.success('Validade do lote corrigida!');
      avisarReservaDaLiberacao(r?.data);
      (r.data?.avisos || []).forEach((a) => toast.warn(a, { autoClose: false }));
      setValidadeTarget(null);
      loadLotes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao corrigir a validade do lote');
    } finally {
      setValidadeSaving(false);
    }
  };

  const abrirCertificado = (l) => {
    setCertificadoTarget(l);
    setCertificadoArquivo(null);
  };

  const confirmarCertificado = async () => {
    if (!certificadoArquivo) return;
    setCertificadoSaving(true);
    try {
      const fd = new FormData();
      fd.append('certificado', certificadoArquivo);
      const r = await api.post(`/almoxarifado/lotes/${certificadoTarget.id}/certificado`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Certificado anexado!');
      avisarReservaDaLiberacao(r?.data);
      setCertificadoTarget(null);
      loadLotes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao anexar certificado');
    } finally {
      setCertificadoSaving(false);
    }
  };

  // "Bloquear" e "Desbloquear" são a única decisão que esta ação oferece — o servidor só aceita
  // a transição EM_ESTOQUE<->BLOQUEADA (mudarStatusSerie), então o destino é sempre o inverso do
  // status atual da série, sem precisar de um select como no modal de status do lote.
  const abrirSerieStatus = (s) => {
    setSerieStatusTarget(s);
    setSerieStatusJustificativa('');
  };

  const confirmarSerieStatus = async () => {
    if (!serieStatusJustificativa.trim()) return;
    const novoStatus = serieStatusTarget.status === 'EM_ESTOQUE' ? 'BLOQUEADA' : 'EM_ESTOQUE';
    setSerieStatusSaving(true);
    try {
      await api.put(`/almoxarifado/series/${serieStatusTarget.id}/status`, {
        status: novoStatus,
        justificativa: serieStatusJustificativa.trim(),
      });
      toast.success('Status da série atualizado!');
      setSerieStatusTarget(null);
      loadLotes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao mudar status da série');
    } finally {
      setSerieStatusSaving(false);
    }
  };

  return (
    <div className="almox-page">
      <div className="almox-header">
        <div>
          <h1>Lotes e Séries</h1>
          <p>
            {!materialSelecionado ? 'Selecione um material para ver os lotes e séries'
              : aba === 'SERIES'
                ? `${series.length} série${series.length !== 1 ? 's' : ''} de ${materialSelecionado.nome}`
                : `${lotes.length} lote${lotes.length !== 1 ? 's' : ''} de ${materialSelecionado.nome}`}
          </p>
        </div>
        <div className="almox-header-actions">
          {/* Task 4 (Etapa 6c): bulk só faz sentido na aba Séries — em Lotes a etiqueta é sempre
              por linha (o lote carrega validade/corrida, não dá pra "imprimir todos" sem contexto
              de qual). Desabilitado sem nenhuma série EM_ESTOQUE — não há o que imprimir.
              Fix round 1: o gate `bloquearSeNaoPode('visualizar', e)` faltava aqui — as ações por
              linha já tinham o gate, e um botão sem ele vira precedente ruim (o próximo botão
              copiado deste não teria gate "porque este não tinha"). */}
          {aba === 'SERIES' && (
            <button className="btn-almox-secondary"
              disabled={!series.some((s) => s.status === 'EM_ESTOQUE')}
              onClick={(e) => {
                if (!bloquearSeNaoPode('visualizar', e)) return;
                setEtiquetas(
                  series.filter((s) => s.status === 'EM_ESTOQUE')
                    .map((s) => montarEtiquetaSerie(materialSelecionado, s, window.location.origin))
                );
              }}>
              <FiTag size={13} /> Etiquetas das séries em estoque
            </button>
          )}
          <button className="btn-almox-secondary" disabled={!materialId} onClick={loadLotes}>
            <FiRefreshCw size={13} /> Atualizar
          </button>
        </div>
      </div>

      {/* Filtro — escolher o material primeiro, os GETs de lotes e séries são por material */}
      <div className="almox-filters">
        <select className="almox-select" value={materialId} onChange={(e) => setMaterialId(e.target.value)}>
          <option value="">Selecionar material...</option>
          {materiais.map((m) => <option key={m.id} value={m.id}>{m.codigo} — {m.nome}</option>)}
        </select>
      </div>

      {/* Abas — Task 10: a Etapa 6 só tinha Lotes; Séries entra aqui porque o filtro (material) é
          o mesmo e as duas listas se complementam (um lote pode ter várias séries dentro). */}
      <div style={{ display: 'flex', gap: 8, margin: '12px 0' }}>
        <button className={aba === 'LOTES' ? 'btn-almox-primary' : 'btn-almox-secondary'} onClick={() => setAba('LOTES')}>Lotes</button>
        <button className={aba === 'SERIES' ? 'btn-almox-primary' : 'btn-almox-secondary'} onClick={() => setAba('SERIES')}>Séries</button>
      </div>

      {/* Tabela — Lotes */}
      {aba === 'LOTES' && (
      <div className="almox-table-container">
        {!materialId ? (
          <div className="almox-empty"><p>Selecione um material para ver os lotes</p></div>
        ) : loading ? <SkeletonTable rows={6} columns={8} /> : lotes.length === 0 ? (
          <div className="almox-empty"><p>Nenhum lote cadastrado para este material</p></div>
        ) : (
          <table className="almox-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Status</th>
                <th>Validade</th>
                <th>Corrida</th>
                <th>Fornecedor</th>
                <th>NF</th>
                <th>Saldo</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {lotes.map((l) => {
                const s = statusInfo(l.status);
                const vencidoLiberado = l.vencido && l.vencimento_liberado;
                return (
                  <tr key={l.id} style={{ background: (destaque.materialId === materialId && destaque.lote === l.codigo) ? 'rgba(79,172,254,0.10)' : undefined }}>
                    <td>{l.codigo}</td>
                    <td>
                      <span className={`almox-badge almox-badge-${s.cls}`}>{s.label}</span>
                      {bloqueadoPorCertificado(l) && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--gmp-warning)', marginTop: 4, maxWidth: 160 }}>
                          Bloqueado por falta de certificado
                        </div>
                      )}
                      {/* Fix round 1: sem isto o operador só descobria se já havia certificado
                          anexado depois de abrir o modal de anexar — a linha da tabela não dizia
                          nada sobre `certificado_arquivo`, que o servidor já devolve no SELECT. */}
                      {l.certificado_arquivo && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--gmp-success)', marginTop: 4 }}>
                          {/* Review final da Etapa 6: o arquivo era gravado e NUNCA visualizável —
                              a tela só o lia como booleano. Quem precisasse conferir o certificado
                              do fornecedor tinha de adivinhar o nome do arquivo no servidor. */}
                          {/* Etapa 33: `certificado_url` vem do SERVIDOR, já assinado. Antes esta
                              linha montava o endereço a partir de `certificado_arquivo` (o nome do
                              arquivo), e URL montada no client não tem assinatura — o link daria
                              404 desde que o diretório deixou de ser público. */}
                          <a href={resolveMaterialPhotoUrl(l.certificado_url)}
                            target="_blank" rel="noopener noreferrer"
                            style={{ color: 'inherit', textDecoration: 'underline' }}
                            title="Abrir o certificado do fornecedor">
                            Ver certificado
                          </a>
                          {/* Etapa 170 (RN-170.03, B1081): certificado_em e o CURRENT_TIMESTAMP (UTC) — o dia de Brasilia (antes
                              lido como hora local: das 21h a meia-noite, o dia de amanha; ilegivel, *Invalid Date*). */}
                          {l.certificado_em ? ` (anexado em ${formatarInstanteDoBanco(l.certificado_em, undefined, '')})` : ''}
                        </div>
                      )}
                    </td>
                    <td>
                      {l.data_validade ? (
                        <>
                          <div style={{ whiteSpace: 'nowrap', color: l.vencido ? 'var(--gmp-error)' : undefined }}>
                            {formatData(l.data_validade)}
                          </div>
                          {l.vencido && (
                            <span
                              className={`almox-badge almox-badge-${vencidoLiberado ? 'ajuste' : 'critico'}`}
                              style={{ marginTop: 4 }}
                            >
                              {vencidoLiberado ? 'VENCIDO (liberado)' : 'VENCIDO'}
                            </span>
                          )}
                          {vencidoLiberado && (
                            <div
                              style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)', marginTop: 4, maxWidth: 200 }}
                              title={l.vencimento_liberado_motivo || ''}
                            >
                              Liberado por usuário #{l.vencimento_liberado_por ?? '—'}
                              {l.vencimento_liberado_motivo ? ` — ${l.vencimento_liberado_motivo}` : ''}
                            </div>
                          )}
                        </>
                      ) : <span style={{ color: 'var(--gmp-text-light)' }}>—</span>}
                      {/* Review final da Etapa 6: `data_fabricacao` existia na tabela desde a
                          Task 1 sem escritor NEM leitor. O escritor é o campo "Fabricação" do
                          item no recebimento; este é o leitor. */}
                      {l.data_fabricacao && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)', marginTop: 4, whiteSpace: 'nowrap' }}>
                          Fabricado em {formatData(l.data_fabricacao)}
                        </div>
                      )}
                    </td>
                    <td style={{ fontSize: '0.85rem' }}>{l.corrida || '—'}</td>
                    <td style={{ fontSize: '0.85rem' }}>{l.fornecedor_nome || '—'}</td>
                    <td style={{ fontSize: '0.85rem' }}>{l.nota_fiscal || '—'}</td>
                    <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {numeroPtBr(l.saldo)} {materialSelecionado?.unidade || ''}
                    </td>
                    <td>
                      <div className="almox-actions">
                        <button className="almox-btn-icon" title="Mudar status (bloquear/reprovar/reativar)"
                          onClick={(e) => { if (!bloquearSeNaoPode('inspecionar', e)) return; abrirStatus(l); }}>
                          <FiSliders />
                        </button>
                        {l.vencido && (
                          <button className="almox-btn-icon" title="Liberar vencimento para consumo"
                            onClick={(e) => { if (!bloquearSeNaoPode('inspecionar', e)) return; abrirVencimento(l); }}>
                            <FiUnlock />
                          </button>
                        )}
                        {/* Etapa 191 (RN-191.13): some so quando o perfil nao tem `inspecionar` (falha
                            aberto enquanto carrega); quem decide e o servidor. */}
                        {pode('inspecionar') && (
                          <button className="almox-btn-icon" title="Corrigir validade" aria-label="Corrigir validade"
                            onClick={(e) => { if (!bloquearSeNaoPode('inspecionar', e)) return; abrirValidade(l); }}>
                            <FiCalendar />
                          </button>
                        )}
                        <button className="almox-btn-icon" title="Anexar certificado do fornecedor"
                          onClick={(e) => { if (!bloquearSeNaoPode('receber_material', e)) return; abrirCertificado(l); }}>
                          <FiUpload />
                        </button>
                        <button className="almox-btn-icon" title="Imprimir etiqueta deste lote"
                          onClick={(e) => {
                            if (!bloquearSeNaoPode('visualizar', e)) return;
                            setEtiquetas([montarEtiquetaLote(materialSelecionado, l, window.location.origin)]);
                          }}>
                          <FiTag />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      )}

      {/* Etapa 50 (C71): o físico e o "sem lote atribuído". FORA do ternário da tabela — o
          material legado com controle de lote e sem lote nenhum cai em "Nenhum lote cadastrado",
          e é justamente o que mais precisa deste bloco (Fase 2 da etapa). */}
      {aba === 'LOTES' && materialId && resumoLotes && resumoLotes.sem_lote_atribuido !== 0 && (
        <div data-testid="resumo-sem-lote" className="almox-hint-banner" style={{ marginTop: 12, fontSize: '0.85rem' }}>
          <div>
            <strong>Sem lote atribuído:</strong> {resumoLotes.sem_lote_atribuido} {materialSelecionado?.unidade || ''}
            {' · '}
            <strong>Físico total do material:</strong> {resumoLotes.fisico} {materialSelecionado?.unidade || ''}
          </div>
          {/* Etapa 197 (T1, RN-197.13): a nota dava a entrega de requisição como exemplo de saída que não
              baixa lote (B204/B205). Desde a 197, em material com controle de lote, o automático da entrega
              baixa do lote que vence primeiro (RN-197.01); as entregas antigas continuam em "sem lote" (B1327). Fase 5 (M6):
              o que os lotes que podem sair não cobrem também sai sem lote (B1323, C464). */}
          <div data-testid="resumo-sem-lote-nota" style={{ marginTop: 4, color: 'var(--gmp-text-light)' }}>
            {'O saldo de cada lote é o atribuído a ele. Na entrega de requisição de material com controle de lote, '
              + 'o que sai no automático baixa do lote que vence primeiro — entregas anteriores a esta mudança podem '
              + 'estar em "sem lote atribuído", e o que os lotes que podem sair (não bloqueados, reprovados ou vencidos sem '
              + 'liberação) não cobrem também sai sem lote. Saídas que não informam lote nos outros casos (material sem controle '
              + 'de lote, entrega de EPI) e o ajuste de saldo total não baixam de lote nenhum; entradas sem lote (por '
              + 'exemplo, antes de ligar o controle de lote) também ficam fora dos lotes. Lotes + sem lote atribuído '
              + '= físico total.'}
          </div>
        </div>
      )}

      {/* Etapa 61 (RN-06): séries presentes ≠ físico — o aviso e, para quem pode ajustar estoque, o
          gesto de regularização. Fica fora da tabela: o caso "físico sem nenhuma série" é justamente
          o de lista vazia. */}
      {aba === 'SERIES' && divergenciaSerie && (
        <div id="series-divergencia" style={{ margin: '0 0 12px', padding: 12, borderRadius: 8, background: 'var(--gmp-surface)', border: '1px solid var(--gmp-warning)' }}>
          <div style={{ fontWeight: 600, color: 'var(--gmp-warning)' }}>
            Séries presentes: {seriesPresentes.length} · Físico: {fisicoSerie}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)', marginTop: 4 }}>
            O número de séries em estoque (em estoque + bloqueadas) não bate com o saldo físico do material.
            {maxCadastrar > 0 && ' Há unidades sem série: a entrega delas fica travada até cadastrar as séries.'}
            {maxBaixar > 0 && ' Há séries que não estão mais no estoque: a entrega poderia oferecê-las.'}
          </div>
          {pode('ajustar_estoque') && regMax > 0 && (
            <div id="series-regularizar" style={{ marginTop: 12 }}>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>Regularizar séries</div>
              {maxCadastrar > 0 ? (
                <div className="almox-field">
                  <label className="almox-label" htmlFor="regularizar-cadastrar">
                    Números de série a cadastrar (um por linha, até {maxCadastrar})
                  </label>
                  <textarea id="regularizar-cadastrar" className="almox-textarea" rows={4}
                    value={regCadastrar} onChange={(e) => setRegCadastrar(e.target.value)} />
                  <div style={{ fontSize: '0.75rem', color: numerosACadastrar.length > maxCadastrar ? 'var(--gmp-error)' : 'var(--gmp-text-light)' }}>
                    {numerosACadastrar.length} de até {maxCadastrar}
                  </div>
                  <div id="regularizar-cadastrar-dica" style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>
                    Para reativar uma série baixada por engano, informe o número dela.
                  </div>
                  {lotes.length > 0 && (
                    <div style={{ marginTop: 8 }}>
                      <label className="almox-label" htmlFor="regularizar-lote">Lote das séries cadastradas</label>
                      <select id="regularizar-lote" className="almox-select" value={regLoteId}
                        onChange={(e) => setRegLoteId(e.target.value)}>
                        <option value="">Sem lote</option>
                        {lotes.map((l) => <option key={l.id} value={l.id}>{l.codigo}</option>)}
                      </select>
                    </div>
                  )}
                </div>
              ) : (
                <div className="almox-field">
                  <div className="almox-label">Séries a baixar como ausentes (até {maxBaixar})</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
                    {seriesPresentes.map((s) => {
                      const id = Number(s.id);
                      const marcada = regBaixar.includes(id);
                      return (
                        <label key={s.id} style={{ fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <input type="checkbox" data-serie-id={id} checked={marcada}
                            disabled={!marcada && regBaixar.length >= maxBaixar}
                            onChange={() => alternarBaixa(id)} />
                          {s.numero}
                        </label>
                      );
                    })}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>{regBaixar.length} de até {maxBaixar}</div>
                </div>
              )}
              <div className="almox-field">
                <label className="almox-label" htmlFor="regularizar-justificativa">
                  Justificativa<span className="required">*</span>
                </label>
                <textarea id="regularizar-justificativa" className="almox-textarea" rows={2}
                  value={regJustificativa} onChange={(e) => setRegJustificativa(e.target.value)}
                  placeholder="Por que as séries estão sendo regularizadas..." />
                {regJustificativa.length > 0 && !regJustificativaOk && (
                  <div style={{ fontSize: '0.75rem', color: 'var(--gmp-error)' }}>
                    A justificativa precisa de pelo menos {JUSTIFICATIVA_REGULARIZAR_MIN} caracteres.
                  </div>
                )}
              </div>
              {regErro && (
                <div id="regularizar-erro" role="alert" style={{ fontSize: '0.8rem', color: 'var(--gmp-error)', marginBottom: 8 }}>{regErro}</div>
              )}
              <button type="button" id="regularizar-confirmar" className="btn-almox-primary"
                disabled={!podeRegularizar} onClick={regularizarSeries}>
                {regSaving ? 'Regularizando...' : 'Regularizar séries'}
              </button>
            </div>
          )}
          {pode('ajustar_estoque') && regMax === 0 && (
            <div style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)', marginTop: 8 }}>
              A diferença é menor que uma unidade — acerte o físico pelo ajuste de estoque.
            </div>
          )}
        </div>
      )}

      {/* Tabela — Séries (Task 10) */}
      {aba === 'SERIES' && (
      <div className="almox-table-container">
        {!materialId ? (
          <div className="almox-empty"><p>Selecione um material para ver as séries</p></div>
        ) : loadingSeries ? <SkeletonTable rows={6} columns={5} /> : series.length === 0 ? (
          <div className="almox-empty"><p>Nenhuma série cadastrada para este material</p></div>
        ) : (
          <table className="almox-table">
            <thead>
              <tr>
                <th>Número</th>
                <th>Status</th>
                <th>Lote</th>
                <th>Localização</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {series.map((s) => {
                const info = serieStatusInfo(s.status);
                const podeMudarStatus = s.status === 'EM_ESTOQUE' || s.status === 'BLOQUEADA';
                return (
                  <tr key={s.id} style={{ background: (destaque.materialId === materialId && destaque.serie === s.numero) ? 'rgba(79,172,254,0.10)' : undefined }}>
                    <td>{s.numero}</td>
                    <td><span className={`almox-badge almox-badge-${info.cls}`}>{info.label}</span></td>
                    <td style={{ fontSize: '0.85rem' }}>{s.lote_codigo || '—'}</td>
                    <td style={{ fontSize: '0.85rem' }}>{s.localizacao_descricao || '—'}</td>
                    <td>
                      <div className="almox-actions">
                        {podeMudarStatus && (
                          <button className="almox-btn-icon"
                            title={s.status === 'EM_ESTOQUE' ? 'Bloquear série' : 'Desbloquear série'}
                            onClick={(e) => { if (!bloquearSeNaoPode('inspecionar', e)) return; abrirSerieStatus(s); }}>
                            {s.status === 'EM_ESTOQUE' ? <FiLock /> : <FiUnlock />}
                          </button>
                        )}
                        <button className="almox-btn-icon" title="Imprimir etiqueta desta série"
                          onClick={(e) => {
                            if (!bloquearSeNaoPode('visualizar', e)) return;
                            setEtiquetas([montarEtiquetaSerie(materialSelecionado, s, window.location.origin)]);
                          }}>
                          <FiTag />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      )}

      {/* Modal — mudar status */}
      {statusTarget && (
        <div className="almox-modal-overlay" onClick={() => { if (!statusSaving) setStatusTarget(null); }}>
          <div className="almox-modal almox-modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>Mudar status do lote</h2>
              <button className="almox-modal-close" onClick={() => setStatusTarget(null)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ marginTop: 0 }}>
                Lote <strong>{statusTarget.codigo}</strong> — status atual{' '}
                <span className={`almox-badge almox-badge-${statusInfo(statusTarget.status).cls}`}>
                  {statusInfo(statusTarget.status).label}
                </span>
              </p>
              <div className="almox-field">
                <label className="almox-label">Novo status<span className="required">*</span></label>
                <select className="almox-form-select" value={statusForm.status}
                  onChange={(e) => setStatusForm((f) => ({ ...f, status: e.target.value }))}>
                  {STATUS_LOTE.map((st) => <option key={st.value} value={st.value}>{st.label}</option>)}
                </select>
              </div>
              <div className="almox-field">
                <label className="almox-label">Justificativa<span className="required">*</span></label>
                <textarea className="almox-input" rows={2} value={statusForm.justificativa}
                  placeholder="Por que o status deste lote está mudando?"
                  onChange={(e) => setStatusForm((f) => ({ ...f, justificativa: e.target.value }))} />
              </div>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setStatusTarget(null)}>Cancelar</button>
              <button className="btn-almox-primary" disabled={statusSaving || !statusForm.justificativa.trim()}
                onClick={confirmarStatus}>
                {statusSaving ? 'Salvando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal — liberar vencimento */}
      {vencimentoTarget && (
        <div className="almox-modal-overlay" onClick={() => { if (!vencimentoSaving) setVencimentoTarget(null); }}>
          <div className="almox-modal almox-modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>Liberar vencimento</h2>
              <button className="almox-modal-close" onClick={() => setVencimentoTarget(null)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ marginTop: 0 }}>
                <strong>{vencimentoTarget.codigo}</strong> venceu em{' '}
                <strong>{formatData(vencimentoTarget.data_validade)}</strong>.
              </p>
              <div className="almox-badge almox-badge-baixo" style={{ display: 'block', padding: '8px 10px', marginBottom: 12, lineHeight: 1.4 }}>
                Isto não "desvence" o lote — ele continua vencido. Só passa a ser aceito numa saída
                de consumo, com a justificativa registrada na auditoria.
              </div>
              <div className="almox-field">
                <label className="almox-label">Justificativa<span className="required">*</span></label>
                <textarea className="almox-input" rows={2} value={vencimentoJustificativa}
                  placeholder="Por que este lote vencido pode ser usado?"
                  onChange={(e) => setVencimentoJustificativa(e.target.value)} />
              </div>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setVencimentoTarget(null)}>Cancelar</button>
              <button className="btn-almox-primary" disabled={vencimentoSaving || !vencimentoJustificativa.trim()}
                onClick={confirmarVencimento}>
                {vencimentoSaving ? 'Salvando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal — corrigir validade (Etapa 191, RN-191.13) */}
      {validadeTarget && (
        <div className="almox-modal-overlay" onClick={() => { if (!validadeSaving) setValidadeTarget(null); }}>
          <div className="almox-modal almox-modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>Corrigir validade</h2>
              <button className="almox-modal-close" onClick={() => setValidadeTarget(null)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ marginTop: 0 }}>
                Lote {validadeTarget.codigo} — validade atual: {formatData(validadeTarget.data_validade) || 'sem validade'}
              </p>
              <div className="almox-field">
                <label className="almox-label" htmlFor="lote-validade-nova">Nova validade<span className="required">*</span></label>
                <input id="lote-validade-nova" className="almox-input" type="date" value={validadeNova}
                  onChange={(e) => setValidadeNova(e.target.value)} />
              </div>
              <div className="almox-field">
                <label className="almox-label" htmlFor="lote-validade-justificativa">Justificativa<span className="required">*</span></label>
                <textarea id="lote-validade-justificativa" className="almox-input" rows={2} value={validadeJustificativa}
                  placeholder="Por que a validade gravada está errada? (ex.: a NF diz 03/2027)"
                  onChange={(e) => setValidadeJustificativa(e.target.value)} />
              </div>
              <div className="almox-badge almox-badge-baixo" style={{ display: 'block', padding: '8px 10px', lineHeight: 1.4 }}>
                A validade vale para todo o saldo do lote. Se ele tinha o vencimento liberado, a liberação cai.
              </div>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setValidadeTarget(null)}>Cancelar</button>
              <button className="btn-almox-primary" disabled={validadeSaving || !validadeNova || !validadeJustificativa.trim()}
                onClick={confirmarValidade}>
                {validadeSaving ? 'Salvando...' : 'Corrigir'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal — anexar certificado */}
      {certificadoTarget && (
        <div className="almox-modal-overlay" onClick={() => { if (!certificadoSaving) setCertificadoTarget(null); }}>
          <div className="almox-modal almox-modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>Anexar certificado</h2>
              <button className="almox-modal-close" onClick={() => setCertificadoTarget(null)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ marginTop: 0 }}>
                Lote <strong>{certificadoTarget.codigo}</strong>
                {certificadoTarget.fornecedor_nome ? ` — ${certificadoTarget.fornecedor_nome}` : ''}
              </p>
              {bloqueadoPorCertificado(certificadoTarget) && (
                <div className="almox-badge almox-badge-baixo" style={{ display: 'block', padding: '8px 10px', marginBottom: 12, lineHeight: 1.4 }}>
                  Este lote está BLOQUEADO por falta de certificado. Anexar o certificado do
                  fornecedor libera o lote automaticamente.
                </div>
              )}
              <div className="almox-field">
                <label className="almox-label" htmlFor="lote-certificado-arquivo">
                  Arquivo (PDF ou imagem)<span className="required">*</span>
                </label>
                <input id="lote-certificado-arquivo" className="almox-input" type="file" accept=".pdf,image/*"
                  onChange={(e) => setCertificadoArquivo(e.target.files?.[0] || null)} />
              </div>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setCertificadoTarget(null)}>Cancelar</button>
              <button className="btn-almox-primary" disabled={certificadoSaving || !certificadoArquivo}
                onClick={confirmarCertificado}>
                {certificadoSaving ? 'Enviando...' : 'Anexar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal — bloquear/desbloquear série (Task 10) */}
      {serieStatusTarget && (
        <div className="almox-modal-overlay" onClick={() => { if (!serieStatusSaving) setSerieStatusTarget(null); }}>
          <div className="almox-modal almox-modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>{serieStatusTarget.status === 'EM_ESTOQUE' ? 'Bloquear série' : 'Desbloquear série'}</h2>
              <button className="almox-modal-close" onClick={() => setSerieStatusTarget(null)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ marginTop: 0 }}>
                Série <strong>{serieStatusTarget.numero}</strong> — status atual{' '}
                <span className={`almox-badge almox-badge-${serieStatusInfo(serieStatusTarget.status).cls}`}>
                  {serieStatusInfo(serieStatusTarget.status).label}
                </span>
              </p>
              <div className="almox-field">
                <label className="almox-label">Justificativa<span className="required">*</span></label>
                <textarea className="almox-input" rows={2} value={serieStatusJustificativa}
                  placeholder="Por que o status desta série está mudando?"
                  onChange={(e) => setSerieStatusJustificativa(e.target.value)} />
              </div>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setSerieStatusTarget(null)}>Cancelar</button>
              <button className="btn-almox-primary" disabled={serieStatusSaving || !serieStatusJustificativa.trim()}
                onClick={confirmarSerieStatus}>
                {serieStatusSaving ? 'Salvando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal — etiquetas (Etapa 6c — Task 4): compartilhado, aberto pela ação por linha (lote
          ou série) ou pelo bulk da aba Séries. `etiquetas: null` = fechado. */}
      <EtiquetasPdfModal etiquetas={etiquetas} onClose={() => setEtiquetas(null)} />
    </div>
  );
};

export default LotesAlmoxarifado;
