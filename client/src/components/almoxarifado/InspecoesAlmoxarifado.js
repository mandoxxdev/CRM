import React, { useState, useEffect, useCallback, useRef } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { FiRefreshCw, FiCheckSquare, FiLock, FiUnlock } from 'react-icons/fi';
import { SkeletonTable } from '../SkeletonLoader';
import { useAlmoxPermissoes } from '../../hooks/useAlmoxPermissoes';
import HistoricoInspecoes from './HistoricoInspecoes';
import { formatarFaixa } from './faixaTolerancia';
import useUltimoPedido from '../../hooks/useUltimoPedido';
import { formatarInstanteDoBanco } from './instanteDoBanco';
import { lerInstanteDoBanco } from '../../utils/dataLocal';
import { numeroPtBr } from './quantidadeDoMovimento';
import { useTiposObrigatorios, mensagemMotivoObrigatorio } from './motivoObrigatorio'; // Etapa 360 (RN-360.06): a escolha da lista obrigatoria
import './Almoxarifado.css';

/**
 * Fila de inspeções pendentes + bloqueio/desbloqueio avulso de material (Etapa 5, Task 6).
 *
 * Única tela de frontend da etapa. O backend (Tasks 1-5) já resolveu a quarentena de verdade:
 * material crítico entra retido, aprovar/reprovar passam pelo motor com claim atômico, bloqueio
 * exige justificativa. Sem tela, nada disso é alcançável — repete o erro da feature 07 (reservas):
 * backend correto que ninguém usa porque não existe botão.
 *
 * Duas regras do servidor a UI tenta evitar que o usuário esbarre à toa (não reimplementa a
 * lógica de saldo, só evita a viagem de ida e volta com um erro óbvio):
 * - `quantidade_aprovada + quantidade_reprovada` tem de fechar com `quantidade_retida`. Deixar
 *   passar sem fechar manda a diferença para o limbo: sai da fila (o item foi "decidido") mas
 *   fica presa em `quantidade_em_inspecao` para sempre — a reserva zumbi da Etapa 4 em outra
 *   roupa.
 * - Reprovar sem dizer por quê é decisão que ninguém consegue auditar depois. O servidor aceita
 *   `observacoes` vazio (não é obrigatório lá), mas a UI exige quando há reprovado: é o único
 *   registro de por que aquele material foi barrado, e sem ele o "SUBSTITUICAO"/"DEVOLVER" que
 *   a feature 12 vai processar não tem contexto nenhum.
 *
 * Decisão de UX: "quantidade aprovada" nasce = retido e "reprovada" nasce = 0 — aprovar o lote
 * inteiro é o caso comum (recebimento sem defeito). Os dois campos continuam editáveis e a
 * validação de fechamento vale igual, então o inspetor não perde nada ajustando para uma
 * reprovação parcial ou total.
 *
 * `useAlmoxPermissoes`/`bloquearSeNaoPode` seguem o padrão do módulo: botão sempre visível,
 * toast no clique se não pode. O gate real é do servidor (requirePermission) — aqui é só para
 * não abrir formulário que vai morrer em 403.
 */

const ENCAMINHAMENTOS = [
  { value: 'DEVOLVER', label: 'Devolver ao fornecedor' },
  { value: 'ANALISE_ENGENHARIA', label: 'Análise da Engenharia' },
  { value: 'SUBSTITUICAO', label: 'Substituição' },
];

const FLAGS_INSPECAO = [
  { key: 'divergencia_quantidade', label: 'Divergência de quantidade' },
  { key: 'divergencia_dimensional', label: 'Divergência dimensional' },
  { key: 'certificado_ausente', label: 'Certificado ausente' },
  { key: 'dano_fisico', label: 'Dano físico' },
  { key: 'material_incorreto', label: 'Material incorreto' },
];

const FORM_DECISAO_VAZIO = {
  quantidade_aprovada: '', quantidade_reprovada: '', encaminhamento: '', observacoes: '',
  divergencia_quantidade: false, divergencia_dimensional: false, certificado_ausente: false,
  dano_fisico: false, material_incorreto: false,
};

// Etapa 161 (C397, residuo do r1): `data_entrada` (o `created_at` do recebimento) e um CURRENT_TIMESTAMP (UTC, sem fuso) — o `new Date(texto)` o lia como hora local
// e, das 21h a meia-noite, o ato de hoje aparecia com o dia de amanha. So a data, como antes.
const formatDataHora = (d) => formatarInstanteDoBanco(d);

/*
 * Etapa 29 — faixa de tolerância exibida no modal.
 *
 * A fórmula mora em `faixaTolerancia.js` e NÃO é copiada aqui: esta função existia duplicada com
 * a da aba Histórico, e a revisão adversarial da Etapa 29 mediu as duas cópias divergirem em
 * `null`/`undefined`/string com vírgula. Duas cópias de uma régua acabam divergindo — é o mesmo
 * argumento pelo qual esta tela não copia a régua de tolerância do servidor.
 *
 * A tela SÓ SOMA para mostrar a faixa; a comparação (conforme/não conforme) é do servidor, que
 * tem o epsilon e a régua congelada no ato (Etapa 27).
 */
const faixaDoPlano = (p) => formatarFaixa(p.valor_nominal, p.desvio_inferior, p.desvio_superior);

const TEXTO_DIVERGENCIA_DERIVADA = 'Derivada das medidas ao salvar — fora da tolerância liga sozinha';

/*
 * Etapa 43 (RN-07) — a caixa "Divergência de quantidade" vira SOMENTE LEITURA.
 *
 * Era o último checkbox desta tela que mandava no banco: `inspectionService.js` gravava
 * `data.divergencia_quantidade ? 1 : 0`, ou seja, o PAYLOAD decidia um fato que o servidor já
 * tinha ao lado (`quantidade_esperada` e `quantidade_recebida` do item). Mesma classe de defeito
 * do `reserva_id` da feature 07: coluna que a spec descrevia como fato e que era só um checkbox.
 * Agora o servidor deriva pela régua de `divergencia.js` e ignora o payload — então a caixa passa
 * a MOSTRAR o fato, como a dimensional faz desde a Etapa 29.
 *
 * ⚠️ A tela NÃO recalcula a divergência, mesmo tendo as duas quantidades à mão. Está vetado por
 * decisão escrita desta feature (nota da B60: "pré-visualizar na tela exigiria uma segunda cópia
 * da régua") — o epsilon de 1e-9 mora num lugar só. A flag `divergencia_quantidade` (0/1) vem
 * DERIVADA na própria linha de `GET /inspecoes/pendentes` (aditivo congelado da T3).
 */
const TEXTO_DIVERGENCIA_QUANTIDADE = 'Do que a conferência registrou — o servidor compara esperada × recebida';
// Enquanto a fila não devolver a flag (ambiente antigo, cache de API), a caixa fica desmarcada e
// desabilitada com este aviso em vez de fingir que sabe. Desmarcada e SEM aviso era exatamente a
// tela que mente quando há divergência — o achado BLOQUEANTE 4 da Fase 2.
const TEXTO_DIVERGENCIA_INDISPONIVEL = 'Ainda não informada pelo servidor nesta fila';
// O caso do meio — característica QUE ESTÁ no plano e que o inspetor NÃO mediu — é o que a
// revisão adversarial da Etapa 29 achou: bastava uma medida conforme para a caixa travar e a
// marcação manual sumir, mesmo com a divergência tendo sido vista noutra característica. O
// servidor deriva por medida, não por característica, então a régua não muda; o que muda é o
// texto dizer o caso em vez de deixar o inspetor supor.
const TEXTO_AJUDA_MEDIDAS = 'Com medidas preenchidas, a divergência dimensional é calculada só pelas '
  + 'características que você mediu. Divergência em algo que o plano não mede — ou numa '
  + 'característica do plano que você deixou em branco — vai em Observações.';

// Etapa 286 (B1676, RN-286.06): situação do instrumento que NÃO mede na inspeção, com o rótulo — a cópia da tela de
// `STATUS_QUE_NAO_MEDE` (server/services/almoxarifado/toolStateMachine.js); mudar lá e aqui juntos. Lista dos que NÃO
// medem: status ausente ou desconhecido mede, como no servidor. Emprestado mede (B1677).
const STATUS_QUE_NAO_MEDE = {
  BAIXADA: 'baixada',
  PERDIDA: 'perdida',
  AVARIADA: 'avariada',
  EM_MANUTENCAO: 'em manutenção',
  BLOQUEADA: 'bloqueada',
};
const rotuloQueNaoMede = (f) => (Object.prototype.hasOwnProperty.call(STATUS_QUE_NAO_MEDE, f.status)
  ? STATUS_QUE_NAO_MEDE[f.status] : null);
// O instrumento que o servidor recusaria (situação ou calibração vencida) — o mesmo critério do `disabled` do seletor.
const instrumentoNaoMede = (f) => !!rotuloQueNaoMede(f) || f.calibracao_vigente === false;
// RN-286.08: as recusas do Salvar que dizem respeito ao instrumento (a lista de instrumentos é buscada de novo).
const ehRecusaDoInstrumento = (msg) => typeof msg === 'string' && (msg.includes('não pode ser usada em medição')
  || msg.includes('calibração vencida ou sem calibração registrada') || msg === 'Ferramenta não encontrada');
// RN-286.07: o aviso da restrição da manutenção, com a régua de pontuação do Emprestar (Ferramentas).
const avisoRestricaoInstrumento = (restricao) => {
  const obs = String(restricao?.observacoes || '').trim();
  if (!obs) return 'Este instrumento voltou da manutenção em uso com restrição. Confira antes de medir.';
  return `Este instrumento voltou da manutenção em uso com restrição: ${obs}${/[.!?…]$/.test(obs) ? '' : '.'} Confira antes de medir.`;
};

// `data_entrada` vem de `recebimentos_material_almoxarifado.created_at`, sempre timestamp
// completo (não a data "meio-dia local" que outras telas do módulo usam para campos DATE puro).
// Etapa 162 (RN-162.08, C405): o texto do banco ('AAAA-MM-DD HH:MM:SS', UTC sem fuso) lido como UTC — o `new Date(d)` o lia como hora
// local, 3 h depois do real, e o recebimento de 24h30 atras aparecia "hoje". Blocos de 24 h (B1036): a regua nao mudou, so o fuso.
const diasEmEspera = (d) => {
  const t = lerInstanteDoBanco(d);
  if (!t) return null;
  return Math.max(0, Math.floor((Date.now() - t.getTime()) / 86400000));
};

const InspecoesAlmoxarifado = () => {
  const { bloquearSeNaoPode } = useAlmoxPermissoes();

  const [pendentes, setPendentes] = useState([]);
  const [materiais, setMateriais] = useState([]);
  const [loading, setLoading] = useState(true);
  const [materialFilter, setMaterialFilter] = useState('');
  // Etapa 29 (C4): 'pendentes' (a fila de sempre) | 'historico' (HistoricoInspecoes). A aba
  // Histórico entra NO LUGAR da tabela de pendentes, nunca junto — os testes desta tela
  // selecionam `.almox-table tbody tr` sem discriminar, e duas tabelas quebrariam o índice.
  const [aba, setAba] = useState('pendentes');

  const [decisaoTarget, setDecisaoTarget] = useState(null);
  const [decisaoForm, setDecisaoForm] = useState(FORM_DECISAO_VAZIO);
  const [saving, setSaving] = useState(false);

  // Etapa 29 — plano do material do modal aberto, instrumentos e o que foi digitado por
  // característica: `{ [plano_id]: { valor, ferramenta_id } }`. `valor` fica STRING até o
  // servidor: parseFloat transformaria '12,4' em 12 em silêncio (Global Constraint 5).
  const [planoMedidas, setPlanoMedidas] = useState([]);
  const [ferramentas, setFerramentas] = useState([]);
  const [medidas, setMedidas] = useState({});
  // Cada abertura do modal invalida a carga anterior: fechar o item A e abrir o B antes de o
  // plano de A chegar não pode deixar o plano de A dentro do modal de B.
  const aberturaRef = useRef(0);

  const [ajusteTarget, setAjusteTarget] = useState(null); // { tipo: 'BLOQUEAR' | 'DESBLOQUEAR' }
  const [ajusteForm, setAjusteForm] = useState({ material_id: '', quantidade: '', justificativa: '', lote_id: '' });
  const [ajusteSaving, setAjusteSaving] = useState(false);
  // Etapa 209 (RN-209.12, Fase 2 itens 1 e 6): o bloqueado por lote do material escolhido no Desbloquear, do
  // `GET /materiais/:id/bloqueado-por-lote` — `{ total, sem_lote, lotes: [{ lote_id, codigo, quantidade }] }` ou null
  // (nao carregado, ou o GET falhou: a janela fica como antes e o servidor decide, M1). Buscado para TODO material, com
  // ou sem `controle_lote`: material sem controle pode sair com lote (Etapa 58) e a quarentena herda o lote (RN-209.02b).
  const [bloqueioDoMaterial, setBloqueioDoMaterial] = useState(null);
  // Etapa 249 (RN-249.10, C500): no Bloquear, os lotes do material com quanto cada um tem livre para bloquear, do
  // `GET /materiais/:id/lotes-para-bloquear` — `[{ lote_id, codigo, saldo, livre }]` ou null (nao carregado / GET falhou: sem o campo,
  // o bloqueio sai sem lote como antes). Mesmo `novoPedidoBloqueio` do Desbloquear: so a resposta do ultimo material pousa.
  const [lotesParaBloquear, setLotesParaBloquear] = useState(null);
  const novoPedidoBloqueio = useUltimoPedido();
  // Etapa 345 (RN-345.07): o motivo da lista no Bloquear — os motivos do cadastro que servem a BLOQUEIO, a escolha ('' / 'OUTRO' / id)
  // e o complemento. Lista vazia ou busca que falha = só a Justificativa de antes. O ref guarda a justificativa digitada antes de a lista
  // chegar (vira "Outro", como no estorno da Etapa 344), e o contador descarta a resposta de uma janela já fechada/reaberta.
  // Etapa 346 (RN-346.08): os mesmos estados servem ao Desbloquear, com os motivos que servem a DESBLOQUEIO.
  const [bloqueioMotivos, setBloqueioMotivos] = useState([]);
  const [bloqueioEscolha, setBloqueioEscolha] = useState('');
  const [bloqueioCompl, setBloqueioCompl] = useState('');
  const bloqueioTextoRef = useRef('');
  const bloqueioBuscaRef = useRef(0);
  // Etapa 360 (RN-360.06, B1782): a busca da lista chegou (mesmo vazia)? So entao a lista vazia trava o gesto marcado como obrigatorio.
  const [bloqueioListaOk, setBloqueioListaOk] = useState(false);

  // Etapa 161 (RN-161.02, C396): trocar o filtro de material com a lista em voo — so a resposta do ultimo pedido mexe na tela
  const novoPedidoLista = useUltimoPedido();
  const loadPendentes = useCallback(async () => {
    const ehUltimo = novoPedidoLista();
    setLoading(true);
    try {
      const params = {};
      if (materialFilter) params.material_id = materialFilter;
      const res = await api.get('/almoxarifado/inspecoes/pendentes', { params });
      if (!ehUltimo()) return;
      setPendentes(res.data || []);
    } catch {
      if (!ehUltimo()) return;
      toast.error('Erro ao carregar inspeções pendentes');
    } finally {
      if (ehUltimo()) setLoading(false);
    }
  }, [materialFilter, novoPedidoLista]);

  const loadMateriais = useCallback(async () => {
    // `/estoque`, não `/materiais`: é quem já traz `quantidade_bloqueada` — o filtro e o modal
    // de bloqueio/desbloqueio precisam do material, não recalculam nada aqui.
    const res = await api.get('/almoxarifado/estoque').catch(() => ({ data: [] }));
    setMateriais(res.data || []);
  }, []);

  useEffect(() => { loadPendentes(); }, [loadPendentes]);
  useEffect(() => { loadMateriais(); }, [loadMateriais]);

  const carregarPlanoDoModal = async (materialId, abertura) => {
    let plano;
    try {
      const res = await api.get('/almoxarifado/planos-inspecao', { params: { material_id: materialId } });
      plano = res.data || [];
    } catch {
      // RN-08: falha de rede NÃO vira "material sem plano" em silêncio — o inspetor decidiria
      // sem medir achando que não havia o que medir.
      toast.warn('Não foi possível carregar o plano de inspeção');
      return;
    }
    if (abertura !== aberturaRef.current) return;
    setPlanoMedidas(plano);
    if (plano.length === 0) return;
    // Instrumentos só interessam se há o que medir (D4).
    try {
      const fer = await api.get('/almoxarifado/ferramentas');
      if (abertura === aberturaRef.current) setFerramentas(fer.data || []);
    } catch {
      toast.warn('Não foi possível carregar os instrumentos');
    }
  };

  const recarregarInstrumentos = async (abertura) => {
    let lista;
    try {
      lista = (await api.get('/almoxarifado/ferramentas')).data || [];
    } catch {
      toast.warn('Não foi possível carregar os instrumentos');
      return;
    }
    if (abertura !== aberturaRef.current) return;
    setFerramentas(lista);
    const medem = new Set(lista.filter((f) => !instrumentoNaoMede(f)).map((f) => String(f.id)));
    setMedidas((atual) => {
      const novo = { ...atual };
      Object.keys(novo).forEach((planoId) => {
        const fid = novo[planoId]?.ferramenta_id;
        if (fid && !medem.has(String(fid))) novo[planoId] = { ...novo[planoId], ferramenta_id: '' };
      });
      return novo;
    });
  };

  const abrirDecisao = (row) => {
    aberturaRef.current += 1;
    setDecisaoTarget(row);
    setDecisaoForm({
      ...FORM_DECISAO_VAZIO,
      // Caso comum: aprovar o lote inteiro. Ver nota de UX no cabeçalho do arquivo.
      quantidade_aprovada: String(row.quantidade_retida),
      quantidade_reprovada: '0',
    });
    setPlanoMedidas([]);
    setFerramentas([]);
    setMedidas({});
    carregarPlanoDoModal(row.material_id, aberturaRef.current);
  };

  const setMedida = (planoId, patch) => setMedidas((m) => ({
    ...m, [planoId]: { valor: '', ferramenta_id: '', ...m[planoId], ...patch },
  }));

  // Só a linha com valor preenchido conta (D3): instrumento escolhido sem valor é ignorado.
  const linhasMedidasPreenchidas = () => planoMedidas
    .map((p) => ({ plano: p, m: medidas[p.id] }))
    .filter(({ m }) => m && m.valor.trim() !== '')
    .map(({ plano, m }) => {
      const linha = { plano_id: plano.id, valor_medido: m.valor };
      if (m.ferramenta_id) linha.ferramenta_id = Number(m.ferramenta_id);
      return linha;
    });

  // B60/RN-02: com qualquer medida preenchida, a divergência dimensional é do servidor.
  const temMedidas = linhasMedidasPreenchidas().length > 0;

  const reprovadaNum = parseFloat(decisaoForm.quantidade_reprovada) || 0;

  // Etapa 43/RN-07: `true` | `false` | `null`. `null` é "a fila não informou" — e é um estado
  // DIFERENTE de "não há divergência", que a caixa mostra com outro texto. Sem essa distinção,
  // um servidor antigo (ou a T3 ainda não mesclada) faria a caixa desmarcada afirmar um fato que
  // ninguém apurou. `Number(...)` porque o SQLite devolve 0/1, não booleano.
  const divergenciaQuantidade = (decisaoTarget == null || decisaoTarget.divergencia_quantidade == null)
    ? null
    : Number(decisaoTarget.divergencia_quantidade) === 1;

  const submitDecisao = async () => {
    const retido = Number(decisaoTarget.quantidade_retida);
    const aprovada = parseFloat(decisaoForm.quantidade_aprovada) || 0;
    const reprovada = parseFloat(decisaoForm.quantidade_reprovada) || 0;

    // Mesmo epsilon do servidor (inspectionService.js): quantidade é REAL, e igualdade estrita
    // travaria aprovação parcial válida de material fracionado com um erro de ponto flutuante.
    if (Math.abs((aprovada + reprovada) - retido) > 1e-6) {
      toast.error(`Aprovado + reprovado (${numeroPtBr(aprovada + reprovada)}) precisa fechar com o retido (${numeroPtBr(retido)})`);
      return;
    }
    if (reprovada > 0 && !decisaoForm.observacoes.trim()) {
      toast.error('Informe uma observação explicando a reprovação');
      return;
    }
    setSaving(true);
    try {
      const payload = { quantidade_aprovada: aprovada, quantidade_reprovada: reprovada };
      if (decisaoForm.observacoes.trim()) payload.observacoes = decisaoForm.observacoes.trim();
      if (reprovada > 0 && decisaoForm.encaminhamento) payload.encaminhamento = decisaoForm.encaminhamento;
      const linhasMedidas = linhasMedidasPreenchidas();
      FLAGS_INSPECAO.forEach(({ key }) => {
        // Com medidas, a flag manual de divergência dimensional NÃO vai: o servidor deriva das
        // medidas, e mandar `true` junto ligaria a divergência mesmo com tudo dentro da faixa.
        if (linhasMedidas.length > 0 && key === 'divergencia_dimensional') return;
        // Etapa 43/RN-07: a de QUANTIDADE nunca vai. O servidor a deriva do item e IGNORA o
        // payload — mandá-la seria deixar no ar a ideia de que a tela ainda manda nesse fato, e
        // o próximo a ler este código reabriria a caixa para edição achando que tem efeito.
        if (key === 'divergencia_quantidade') return;
        if (decisaoForm[key]) payload[key] = true;
      });
      // A chave só entra se houver linha (achado 12): `medidas: []` é outra coisa para o servidor.
      if (linhasMedidas.length > 0) payload.medidas = linhasMedidas;

      const res = await api.post(`/almoxarifado/recebimentos/itens/${decisaoTarget.item_id}/inspecionar`, payload);
      const registradas = res.data?.medidas_registradas;
      if (registradas > 0) {
        // RN-07: o resultado da régua vem do servidor — a tela não pré-calcula (D2).
        toast.success(`Inspeção registrada! Divergência dimensional: ${res.data.divergencia_dimensional ? 'sim' : 'não'} `
          + `(${registradas} medida${registradas !== 1 ? 's' : ''})`);
      } else {
        toast.success('Inspeção registrada!');
      }
      // Etapa 229 (B1512): a parte aprovada caiu num lote impedido — nada foi reservado no lugar; o servidor manda o código do lote.
      if (res.data?.lote_impedido) {
        toast.warn(`O lote ${res.data.lote_impedido} continua bloqueado, reprovado ou vencido: as peças aprovadas vão para quem `
          + 'espera quando o lote for liberado.');
      }
      setDecisaoTarget(null);
      loadPendentes();
    } catch (err) {
      const msg = err.response?.data?.error;
      toast.error(msg || 'Erro ao registrar inspeção');
      // Etapa 286 (RN-286.08, B1679): a recusa foi pelo instrumento — a situação dele mudou com a janela aberta. Busca a lista de novo
      // para o instrumento aparecer com o motivo, e devolve para "— sem instrumento —" a linha cujo instrumento sumiu ou não mede mais
      // (Fase 2, achado 2: senão o select mostrava "sem instrumento" com o id no estado, ou o recusado seguia escolhido).
      if (ehRecusaDoInstrumento(msg)) recarregarInstrumentos(aberturaRef.current);
    } finally {
      setSaving(false);
    }
  };

  const abrirAjuste = (tipo) => {
    setAjusteTarget({ tipo });
    setAjusteForm({ material_id: '', quantidade: '', justificativa: '', lote_id: '' });
    novoPedidoBloqueio(); // invalida o GET de uma janela anterior ainda em voo
    setBloqueioDoMaterial(null);
    setLotesParaBloquear(null);
    setBloqueioListaOk(false);
    setBloqueioMotivos([]);
    setBloqueioEscolha('');
    setBloqueioCompl('');
    bloqueioTextoRef.current = '';
    const busca = ++bloqueioBuscaRef.current;
    // Etapa 346 (RN-346.08): o Desbloquear busca os motivos do DESBLOQUEIO; o Bloquear, os do BLOQUEIO (345).
    const tipoDoMotivo = tipo === 'BLOQUEAR' ? 'BLOQUEIO' : 'DESBLOQUEIO';
    api.get(`/almoxarifado/motivos-movimentacao?tipo=${tipoDoMotivo}`)
      .then((res) => {
        if (busca !== bloqueioBuscaRef.current) return;
        const lista = Array.isArray(res?.data) ? res.data : [];
        setBloqueioMotivos(lista);
        setBloqueioListaOk(true);
        if (lista.length && bloqueioTextoRef.current.trim()) setBloqueioEscolha('OUTRO');
      })
      .catch(() => { if (busca === bloqueioBuscaRef.current) setBloqueioMotivos([]); });
  };

  // Etapa 209 (RN-209.12): no Desbloquear, trocar o material zera o lote e busca o bloqueado por lote dele. So a resposta
  // do ultimo material escolhido pousa (trocar A -> B com A em voo nao pode mostrar os lotes de A na janela de B).
  const escolherMaterialDoAjuste = async (materialId) => {
    setAjusteForm((f) => ({ ...f, material_id: materialId, lote_id: '' }));
    const ehUltimo = novoPedidoBloqueio();
    setBloqueioDoMaterial(null);
    setLotesParaBloquear(null);
    if (ajusteTarget?.tipo === 'BLOQUEAR' && materialId) {
      try {
        const res = await api.get(`/almoxarifado/materiais/${materialId}/lotes-para-bloquear`);
        if (!ehUltimo()) return;
        setLotesParaBloquear(Array.isArray(res.data?.lotes) ? res.data.lotes : null);
      } catch {
        if (!ehUltimo()) return;
        setLotesParaBloquear(null); // sem o campo; o servidor decide
      }
      return;
    }
    if (ajusteTarget?.tipo !== 'DESBLOQUEAR' || !materialId) return;
    try {
      const res = await api.get(`/almoxarifado/materiais/${materialId}/bloqueado-por-lote`);
      if (!ehUltimo()) return;
      setBloqueioDoMaterial(res.data || null);
    } catch {
      // Falhou: a janela fica como antes (sem o campo) e o servidor decide (M1 se o "sem lote" nao cobrir).
      if (!ehUltimo()) return;
      setBloqueioDoMaterial(null);
    }
  };

  // O campo Lote so existe quando ha lote com bloqueado (Fase 2 item 1); com `lotes: []` nao exige nada (item 6).
  const lotesBloqueados = ajusteTarget?.tipo === 'DESBLOQUEAR' && Array.isArray(bloqueioDoMaterial?.lotes)
    ? bloqueioDoMaterial.lotes : [];
  const semLoteBloqueado = Number(bloqueioDoMaterial?.sem_lote) || 0;
  const exigeLote = lotesBloqueados.length > 0;
  // Etapa 249 (RN-249.10): no Bloquear o lote e OPCIONAL — vazio = "Sem lote (não indicar)", o bloqueio de sempre.
  const lotesDoBloquear = ajusteTarget?.tipo === 'BLOQUEAR' && Array.isArray(lotesParaBloquear) ? lotesParaBloquear : [];
  // Etapa 360 (RN-360.06, B1782): BLOQUEIO (no Bloquear) ou DESBLOQUEIO (no Desbloquear) marcado na escolha da lista obrigatoria — sem
  // "Outro (digitar)" (o "Outro" posto por um texto ja digitado vira "Selecionar motivo...", B1726), a recusa antes de enviar com a frase do
  // servidor e, com a lista que chegou vazia, a frase de "sem motivo ativo" no lugar da justificativa e o Confirmar desabilitado.
  const tiposObrigAjuste = useTiposObrigatorios(!!ajusteTarget);
  const tipoDoAjuste = ajusteTarget?.tipo === 'BLOQUEAR' ? 'BLOQUEIO' : 'DESBLOQUEIO';
  const ajusteObrigatorio = !!ajusteTarget && tiposObrigAjuste.includes(tipoDoAjuste);
  const bloqueioPelaLista = !!ajusteTarget && bloqueioMotivos.length > 0;
  const ajusteSemMotivoAtivo = ajusteObrigatorio && bloqueioListaOk && !bloqueioPelaLista;
  const bloqueioEscolhaEfetiva = ajusteObrigatorio && bloqueioEscolha === 'OUTRO' ? '' : bloqueioEscolha;
  const bloqueioIdEscolhido = bloqueioPelaLista && bloqueioEscolhaEfetiva !== '' && bloqueioEscolhaEfetiva !== 'OUTRO' ? Number(bloqueioEscolhaEfetiva) : null;
  const comJustificativa = bloqueioPelaLista ? bloqueioEscolhaEfetiva === 'OUTRO' : !ajusteSemMotivoAtivo;

  const confirmarAjuste = async () => {
    const materialId = ajusteForm.material_id;
    const quantidade = parseFloat(ajusteForm.quantidade);
    if (!materialId || !(quantidade > 0)) {
      toast.error('Selecione o material e informe uma quantidade maior que zero');
      return;
    }
    if (ajusteSemMotivoAtivo) {
      toast.error(mensagemMotivoObrigatorio.semMotivo(tipoDoAjuste));
      return;
    }
    if (ajusteObrigatorio && bloqueioPelaLista && !bloqueioIdEscolhido) {
      toast.error(mensagemMotivoObrigatorio.exige(tipoDoAjuste));
      return;
    }
    if (bloqueioPelaLista && bloqueioEscolhaEfetiva === '') {
      toast.error(`Escolha o motivo do ${ajusteTarget.tipo === 'BLOQUEAR' ? 'bloqueio' : 'desbloqueio'} ou "Outro (digitar)"`);
      return;
    }
    if (!bloqueioIdEscolhido && !ajusteForm.justificativa.trim()) {
      toast.error('Justificativa é obrigatória');
      return;
    }
    if (exigeLote && !ajusteForm.lote_id) {
      toast.error('Selecione o lote');
      return;
    }
    setAjusteSaving(true);
    try {
      const endpoint = ajusteTarget.tipo === 'BLOQUEAR' ? 'bloquear' : 'desbloquear';
      // Etapa 345 (RN-345.07) / 346 (RN-346.08): motivo da lista → { motivo_id, justificativa? (o complemento) }; senão a justificativa de antes.
      const corpo = bloqueioIdEscolhido
        ? { quantidade, motivo_id: bloqueioIdEscolhido, ...(bloqueioCompl.trim() ? { justificativa: bloqueioCompl.trim() } : {}) }
        : { quantidade, justificativa: ajusteForm.justificativa.trim() };
      // "Sem lote" (SEM_LOTE) vai sem `lote_id`: o servidor tira so do "sem lote" (RN-209.05).
      if (exigeLote && ajusteForm.lote_id !== 'SEM_LOTE') corpo.lote_id = Number(ajusteForm.lote_id);
      if (lotesDoBloquear.length > 0 && ajusteForm.lote_id) corpo.lote_id = Number(ajusteForm.lote_id);
      await api.post(`/almoxarifado/materiais/${materialId}/${endpoint}`, corpo);
      toast.success(ajusteTarget.tipo === 'BLOQUEAR' ? 'Material bloqueado!' : 'Material desbloqueado!');
      setAjusteTarget(null);
      loadMateriais();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao ajustar o bloqueio do material');
    } finally {
      setAjusteSaving(false);
    }
  };

  return (
    <div className="almox-page">
      <div className="almox-header">
        <div>
          <h1>Inspeções</h1>
          <p>
            {aba === 'historico'
              ? 'Inspeções decididas e as medidas registradas em cada uma'
              : `${pendentes.length} inspeç${pendentes.length !== 1 ? 'ões' : 'ão'} pendente${pendentes.length !== 1 ? 's' : ''}`}
          </p>
        </div>
        <div className="almox-header-actions">
          {aba === 'pendentes' && (
            <button className="btn-almox-secondary" onClick={loadPendentes}>
              <FiRefreshCw size={13} /> Atualizar
            </button>
          )}
          <button className="btn-almox-secondary"
            title="Bloqueia material fora do fluxo de inspeção — ex.: avaria encontrada na prateleira"
            onClick={(e) => { if (!bloquearSeNaoPode('ajustar_estoque', e)) return; abrirAjuste('BLOQUEAR'); }}>
            <FiLock size={13} /> Bloquear Material
          </button>
          <button className="btn-almox-secondary"
            title="Devolve ao disponível uma quantidade bloqueada anteriormente"
            onClick={(e) => { if (!bloquearSeNaoPode('ajustar_estoque', e)) return; abrirAjuste('DESBLOQUEAR'); }}>
            <FiUnlock size={13} /> Desbloquear Material
          </button>
        </div>
      </div>

      {/* Abas — molde de LotesAlmoxarifado.js/FerramentasAlmoxarifado.js: botões primary/secondary
          alternando, sem CSS novo. O filtro de material abaixo vale para as duas. */}
      <div className="almox-abas" style={{ display: 'flex', gap: 8, margin: '12px 0' }}>
        <button className={aba === 'pendentes' ? 'btn-almox-primary' : 'btn-almox-secondary'} onClick={() => setAba('pendentes')}>Pendentes</button>
        <button className={aba === 'historico' ? 'btn-almox-primary' : 'btn-almox-secondary'} onClick={() => setAba('historico')}>Histórico</button>
      </div>

      {/* Filtros */}
      <div className="almox-filters">
        <select className="almox-select" value={materialFilter} onChange={(e) => setMaterialFilter(e.target.value)}>
          <option value="">Todos os materiais</option>
          {materiais.map((m) => <option key={m.id} value={m.id}>{m.codigo} — {m.nome}</option>)}
        </select>
        {materialFilter && (
          <button className="btn-almox-secondary" onClick={() => setMaterialFilter('')}>Limpar</button>
        )}
      </div>

      {/* Aba Histórico — no lugar da tabela de pendentes (C4). */}
      {aba === 'historico' && <HistoricoInspecoes materialFilter={materialFilter} />}

      {/* Tabela — Pendentes */}
      {aba === 'pendentes' && (
      <div className="almox-table-container">
        {loading ? <SkeletonTable rows={8} columns={5} /> : pendentes.length === 0 ? (
          <div className="almox-empty"><p>Nenhuma inspeção pendente</p></div>
        ) : (
          <table className="almox-table">
            <thead>
              <tr>
                <th>Material</th>
                <th>Retido</th>
                <th>Recebimento</th>
                <th>Entrada</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {pendentes.map((p) => {
                const dias = diasEmEspera(p.data_entrada);
                return (
                  <tr key={p.item_id}>
                    <td>
                      <div>{p.material_nome}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>{p.material_codigo}</div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontWeight: 700 }}>
                      {numeroPtBr(p.quantidade_retida)} {p.material_unidade}
                    </td>
                    <td>
                      <div>{p.recebimento_numero || `#${p.recebimento_id}`}</div>
                      {p.nota_fiscal && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>NF {p.nota_fiscal}</div>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.8rem', color: 'var(--gmp-text-light)' }}>
                      <div>{formatDataHora(p.data_entrada)}</div>
                      {dias !== null && <div>{dias === 0 ? 'hoje' : `há ${dias} dia${dias !== 1 ? 's' : ''}`}</div>}
                    </td>
                    <td>
                      <div className="almox-actions">
                        <button className="almox-btn-icon" title="Decidir inspeção (aprovar/reprovar)"
                          onClick={(e) => { if (!bloquearSeNaoPode('inspecionar', e)) return; abrirDecisao(p); }}>
                          <FiCheckSquare />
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

      {/* Modal — decidir inspeção */}
      {decisaoTarget && (
        <div className="almox-modal-overlay" onClick={() => { if (!saving) setDecisaoTarget(null); }}>
          <div className="almox-modal" onClick={(e) => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>Decidir Inspeção</h2>
              <button className="almox-modal-close" onClick={() => setDecisaoTarget(null)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ marginTop: 0 }}>
                <strong>{decisaoTarget.material_nome}</strong> ({decisaoTarget.material_codigo}) — retido{' '}
                <strong>{numeroPtBr(decisaoTarget.quantidade_retida)} {decisaoTarget.material_unidade}</strong>
                <br />
                <span style={{ fontSize: '0.82rem', color: 'var(--gmp-text-light)' }}>
                  Recebimento {decisaoTarget.recebimento_numero || `#${decisaoTarget.recebimento_id}`}
                  {decisaoTarget.nota_fiscal ? ` · NF ${decisaoTarget.nota_fiscal}` : ''}
                  {/* Etapa 43: as duas quantidades vêm da fila (aditivo da T3) só para o
                      inspetor VER o fato que liga a caixa de divergência de quantidade. A tela
                      não as compara — a régua é do servidor. */}
                  {decisaoTarget.quantidade_esperada != null && decisaoTarget.quantidade_recebida != null && (
                    <> · esperada {numeroPtBr(decisaoTarget.quantidade_esperada)} · recebida {numeroPtBr(decisaoTarget.quantidade_recebida)}</>
                  )}
                </span>
              </p>
              <div className="almox-form-grid">
                <div className="almox-field">
                  <label className="almox-label">Quantidade aprovada</label>
                  <input className="almox-input" type="number" min="0" step="any"
                    value={decisaoForm.quantidade_aprovada}
                    onChange={(e) => setDecisaoForm((f) => ({ ...f, quantidade_aprovada: e.target.value }))} />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Quantidade reprovada</label>
                  <input className="almox-input" type="number" min="0" step="any"
                    value={decisaoForm.quantidade_reprovada}
                    onChange={(e) => setDecisaoForm((f) => ({ ...f, quantidade_reprovada: e.target.value }))} />
                </div>
                {reprovadaNum > 0 && (
                  <div className="almox-field">
                    <label className="almox-label">Encaminhamento</label>
                    <select className="almox-form-select" value={decisaoForm.encaminhamento}
                      onChange={(e) => setDecisaoForm((f) => ({ ...f, encaminhamento: e.target.value }))}>
                      <option value="">—</option>
                      {ENCAMINHAMENTOS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                )}
                <div className="almox-field almox-form-full">
                  <label className="almox-label">
                    Observações{reprovadaNum > 0 && <span className="required">*</span>}
                  </label>
                  <textarea className="almox-input" rows={2} value={decisaoForm.observacoes}
                    placeholder={reprovadaNum > 0 ? 'Por que este material foi reprovado?' : 'Opcional'}
                    onChange={(e) => setDecisaoForm((f) => ({ ...f, observacoes: e.target.value }))} />
                </div>
                <div className="almox-field almox-form-full">
                  <label className="almox-label">Problemas identificados</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px' }}>
                    {FLAGS_INSPECAO.map(({ key, label }) => {
                      // RN-02: `checked={false}` de propósito, não o estado — o estado fica
                      // guardado para a caixa voltar como estava se o inspetor limpar as medidas.
                      const derivadaPorMedida = key === 'divergencia_dimensional' && temMedidas;
                      // Etapa 43/RN-07: a de QUANTIDADE é derivada SEMPRE, não só às vezes — o
                      // servidor a calcula com ou sem medidas, e ignora o payload.
                      const derivadaPelaFila = key === 'divergencia_quantidade';
                      const derivada = derivadaPorMedida || derivadaPelaFila;
                      const marcada = derivadaPelaFila
                        ? divergenciaQuantidade === true
                        : (derivadaPorMedida ? false : decisaoForm[key]);
                      const nota = derivadaPelaFila
                        ? (divergenciaQuantidade === null ? TEXTO_DIVERGENCIA_INDISPONIVEL : TEXTO_DIVERGENCIA_QUANTIDADE)
                        : TEXTO_DIVERGENCIA_DERIVADA;
                      return (
                        <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 400, fontSize: '0.85rem' }}>
                          <input type="checkbox" checked={marcada} disabled={derivada}
                            onChange={(e) => setDecisaoForm((f) => ({ ...f, [key]: e.target.checked }))} />
                          {label}
                          {derivada && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>
                              — {nota}
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </div>
                {planoMedidas.length > 0 && (
                  <div className="almox-field almox-form-full almox-medidas-plano">
                    <label className="almox-label">Medidas do plano</label>
                    {planoMedidas.map((p) => {
                      const m = medidas[p.id] || { valor: '', ferramenta_id: '' };
                      return (
                        <div key={p.id} className="almox-medida-linha"
                          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px', marginBottom: 8 }}>
                          <label style={{ gridColumn: '1 / -1', fontWeight: 400, fontSize: '0.85rem' }}>
                            {p.caracteristica}{p.unidade ? ` (${p.unidade})` : ''} — nominal {p.valor_nominal} · faixa {faixaDoPlano(p)}
                          </label>
                          <input className="almox-input" type="text" inputMode="decimal"
                            placeholder="ex.: 12.40 (ponto decimal)" value={m.valor}
                            onChange={(e) => setMedida(p.id, { valor: e.target.value })} />
                          <select className="almox-form-select" value={m.ferramenta_id}
                            onChange={(e) => setMedida(p.id, { ferramenta_id: e.target.value })}>
                            <option value="">— sem instrumento —</option>
                            {ferramentas.map((f) => {
                              // D4: vencida aparece, mas desabilitada — o servidor recusaria de
                              // qualquer jeito; `null` (não exige calibração) aparece normal.
                              // Etapa 177 Fase 5 (B1146) e Etapa 286 (RN-286.06, B1676): baixada, perdida, avariada, em manutenção e
                              // bloqueada aparecem desabilitadas com o motivo — o servidor recusa; a situação vence o rótulo de vencida.
                              const naoMede = rotuloQueNaoMede(f);
                              const vencida = !naoMede && f.calibracao_vigente === false;
                              // RN-286.07 (B1678): a restrição da manutenção avisa, não bloqueia.
                              const comRestricao = !naoMede && !vencida && !!f.restricao;
                              return (
                                <option key={f.id} value={f.id} disabled={vencida || !!naoMede}>
                                  {f.nome}{f.codigo_patrimonio ? ` (${f.codigo_patrimonio})` : ''}{vencida ? ' (calibração vencida)' : ''}{naoMede ? ` (${naoMede} — não mede)` : ''}{comRestricao ? ' (uso com restrição)' : ''}
                                </option>
                              );
                            })}
                          </select>
                          {(() => {
                            const escolhido = m.ferramenta_id
                              ? ferramentas.find((f) => String(f.id) === String(m.ferramenta_id)) : null;
                            if (!escolhido || !escolhido.restricao || instrumentoNaoMede(escolhido)) return null;
                            return (
                              <p role="note" className="almox-badge almox-badge-baixo almox-aviso-restricao-instrumento"
                                style={{ gridColumn: '1 / -1', display: 'block', whiteSpace: 'normal', margin: 0, padding: '6px 10px' }}>
                                {avisoRestricaoInstrumento(escolhido.restricao)}
                              </p>
                            );
                          })()}
                        </div>
                      );
                    })}
                    <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: 'var(--gmp-text-light)' }}>
                      {TEXTO_AJUDA_MEDIDAS}
                    </p>
                  </div>
                )}
              </div>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setDecisaoTarget(null)}>Cancelar</button>
              <button className="btn-almox-primary" disabled={saving} onClick={submitDecisao}>
                {saving ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal — bloqueio/desbloqueio avulso */}
      {ajusteTarget && (
        <div className="almox-modal-overlay" onClick={() => { if (!ajusteSaving) setAjusteTarget(null); }}>
          <div className="almox-modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>{ajusteTarget.tipo === 'BLOQUEAR' ? 'Bloquear material' : 'Desbloquear material'}</h2>
              <button className="almox-modal-close" onClick={() => setAjusteTarget(null)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ marginTop: 0, fontSize: '0.82rem', color: 'var(--gmp-text-light)' }}>
                {ajusteTarget.tipo === 'BLOQUEAR'
                  ? 'Tira material do disponível sem passar por inspeção ou requisição — ex.: avaria encontrada na prateleira.'
                  : 'Devolve ao disponível uma quantidade bloqueada anteriormente.'}
              </p>
              <div className="almox-field">
                <label className="almox-label">Material<span className="required">*</span></label>
                <select className="almox-form-select" value={ajusteForm.material_id}
                  onChange={(e) => escolherMaterialDoAjuste(e.target.value)}>
                  <option value="">Selecionar material...</option>
                  {materiais.map((m) => <option key={m.id} value={m.id}>{m.codigo} — {m.nome}</option>)}
                </select>
              </div>
              {exigeLote && (
                <div className="almox-field">
                  <label className="almox-label">Lote<span className="required">*</span></label>
                  <select className="almox-form-select" value={ajusteForm.lote_id}
                    onChange={(e) => setAjusteForm((f) => ({ ...f, lote_id: e.target.value }))}>
                    <option value="">Selecione o lote</option>
                    {lotesBloqueados.map((l) => (
                      <option key={l.lote_id} value={l.lote_id}>{`${l.codigo} — ${numeroPtBr(l.quantidade)} bloqueado(s)`}</option>
                    ))}
                    {semLoteBloqueado > 0 && <option value="SEM_LOTE">{`Sem lote — ${numeroPtBr(semLoteBloqueado)}`}</option>}
                  </select>
                </div>
              )}
              {lotesDoBloquear.length > 0 && (
                <div className="almox-field">
                  <label className="almox-label">Lote</label>
                  <select className="almox-form-select" value={ajusteForm.lote_id}
                    onChange={(e) => setAjusteForm((f) => ({ ...f, lote_id: e.target.value }))}>
                    <option value="">Sem lote (não indicar)</option>
                    {lotesDoBloquear.map((l) => (
                      <option key={l.lote_id} value={l.lote_id} disabled={!(Number(l.livre) > 0)}>
                        {`${l.codigo} — ${l.livre} livre(s) para bloquear`}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="almox-field">
                <label className="almox-label">Quantidade<span className="required">*</span></label>
                <input className="almox-input" type="number" min="0" step="any"
                  value={ajusteForm.quantidade}
                  onChange={(e) => setAjusteForm((f) => ({ ...f, quantidade: e.target.value }))} />
              </div>
              {bloqueioPelaLista && (
                <div className="almox-field">
                  <label className="almox-label" htmlFor="bloqueio-motivo-cadastro">{ajusteTarget.tipo === 'BLOQUEAR' ? 'Motivo do bloqueio' : 'Motivo do desbloqueio'}<span className="required">*</span></label>
                  <select id="bloqueio-motivo-cadastro" className="almox-form-select" value={bloqueioEscolhaEfetiva}
                    onChange={(e) => {
                      // Trocar de escolha limpa a justificativa e o complemento: o servidor recusa motivo_id e texto juntos.
                      setBloqueioEscolha(e.target.value);
                      setAjusteForm((f) => ({ ...f, justificativa: '' }));
                      bloqueioTextoRef.current = '';
                      setBloqueioCompl('');
                    }}>
                    <option value="">Selecionar motivo...</option>
                    {bloqueioMotivos.map((m) => <option key={m.id} value={String(m.id)}>{m.nome}</option>)}
                    {!ajusteObrigatorio && <option value="OUTRO">Outro (digitar)</option>}
                  </select>
                </div>
              )}
              {bloqueioIdEscolhido && (
                <div className="almox-field">
                  <label className="almox-label" htmlFor="bloqueio-motivo-complemento">Complemento (opcional)</label>
                  <input id="bloqueio-motivo-complemento" className="almox-input" value={bloqueioCompl}
                    onChange={(e) => setBloqueioCompl(e.target.value)} placeholder="Detalhe que acompanha o motivo" />
                </div>
              )}
              {ajusteSemMotivoAtivo && (
                <div className="almox-hint" data-testid="ajuste-motivo-obrigatorio" style={{ color: '#e67e22' }}>
                  {mensagemMotivoObrigatorio.semMotivo(tipoDoAjuste)}
                </div>
              )}
              {comJustificativa && (
                <div className="almox-field">
                  <label className="almox-label">Justificativa<span className="required">*</span></label>
                  <textarea className="almox-input" rows={2} value={ajusteForm.justificativa}
                    placeholder={ajusteTarget.tipo === 'BLOQUEAR' ? 'Por que este material está sendo bloqueado?' : 'Por que este material está sendo desbloqueado?'}
                    onChange={(e) => {
                      setAjusteForm((f) => ({ ...f, justificativa: e.target.value }));
                      bloqueioTextoRef.current = e.target.value;
                    }} />
                </div>
              )}
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setAjusteTarget(null)}>Cancelar</button>
              <button className="btn-almox-primary" disabled={ajusteSaving || ajusteSemMotivoAtivo} onClick={confirmarAjuste}>
                {ajusteSaving ? 'Salvando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InspecoesAlmoxarifado;
