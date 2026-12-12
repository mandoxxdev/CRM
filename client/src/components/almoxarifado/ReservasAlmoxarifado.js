import React, { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { FiPlus, FiRefreshCw, FiUnlock, FiShuffle, FiClock, FiRepeat } from 'react-icons/fi';
import { SkeletonTable } from '../SkeletonLoader';
import ExtratoMaterialModal from './ExtratoMaterialModal';
import { useAlmoxPermissoes } from '../../hooks/useAlmoxPermissoes';
import { useAuth } from '../../context/AuthContext';
import AvisoDaListaRecusada, { OpcaoForaDaLista } from './AvisoDaListaRecusada';
import useUltimoPedido from '../../hooks/useUltimoPedido';
import { hojeLocalISO } from '../../utils/dataLocal';
import { numeroPtBr } from './quantidadeDoMovimento'; // Etapa 298 (RN-298.04, B1702): a fracao com virgula
import './Almoxarifado.css';

/**
 * Tela de reservas (feature 07, Etapa 4 — Task 4 do plano).
 *
 * Reservar é segurar saldo: `quantidade_reservada` sobe no material e sai do disponível.
 * O que a tela precisa deixar óbvio, e por quê:
 *
 * - `saldo` (quantidade − utilizada), não só `quantidade`. Reserva parcialmente consumida é o
 *   caso NORMAL depois que a entrega de requisição passou a baixar contra a reserva. Mostrar
 *   só a quantidade original faria uma reserva já consumida pela metade parecer que ainda
 *   segura o dobro do que segura.
 * - `origem`. Reserva REQUISICAO tem dono — a requisição que a criou na aprovação. Liberar à
 *   mão devolve o saldo ao bolo geral e a entrega daquela requisição volta a disputar estoque
 *   com todo mundo, que é exatamente a corrida que a Etapa 4 fechou. Daí o aviso no modal.
 * - EXPIRADA ≠ LIBERADA. Ambas devolveram o saldo, mas a primeira venceu sozinha (job) e a
 *   segunda alguém soltou. Cores diferentes de propósito: expiração em massa é sintoma de
 *   prazo mal configurado, e some se as duas virarem a mesma coisa na tela.
 *
 * Permissões seguem o padrão do módulo: botão sempre visível, `bloquearSeNaoPode` no clique.
 * O gate real é do servidor (requirePermission) — aqui é só para não abrir formulário que vai
 * morrer em 403.
 */

const STATUS = [
  { value: 'ATIVA', label: 'Ativa', cls: 'aberto' },
  { value: 'CONSUMIDA', label: 'Consumida', cls: 'concluido' },
  { value: 'LIBERADA', label: 'Liberada', cls: 'cancelado' },
  { value: 'EXPIRADA', label: 'Expirada', cls: 'critico' },
];

const statusInfo = (s) => STATUS.find((x) => x.value === s) || { label: s || '—', cls: 'ajuste' };

// Etapa 221 (RN-221.10, B1472): o aviso sob o "Disponivel" do material com controle de lote.
export const AVISO_LOTE_IMPEDIDO_RESERVA = 'Peças em lote bloqueado, reprovado ou vencido não entram na reserva.';
// Etapa 222 (RN-222.09, B1478): o mesmo aviso com o numero do material escolhido (lido do extrato).
export const avisoLoteImpedidoComNumero = (n, unidade) =>
  `${numeroPtBr(n)}${unidade ? ` ${unidade}` : ''} deste material estão em lote bloqueado, reprovado ou vencido e não entram na reserva.`;
// Etapa 223 (RN-223.10, B1483): na lista de materiais (linhas do `/estoque`), o numero DEPOIS do parentese do Disponivel — o impedido
// pode passar do disponivel (B1381/B1471), dentro do parentese pareceria parte dele (Fase 2 M2). So com numero finito > 0.
export const sufixoLoteImpedido = (m) => {
  const n = m.lote_impedido;
  return n != null && Number.isFinite(Number(n)) && Number(n) > 0 ? ` · ${numeroPtBr(n)} em lote impedido` : '';
};

const FORM_VAZIO = {
  material_id: '', quantidade: '', projeto_id: '', os_id: '', os_referencia: '',
  cliente_id: '', equipamento: '', submontagem: '', data_necessidade: '', expira_em: '',
  observacoes: '',
};

// Etapa 161 (C397, residuo do r1): `expira_em` e coluna SO de data (o `type="date"` do formulario — o ultimo dia valido do hold);
// a "vencida" compara com o hoje LOCAL. O `toISOString` dava o dia UTC: das 21h a meia-noite a reserva que vence hoje ja aparecia vencida.
const hoje = () => hojeLocalISO();

// Número da requisição (REQ-…) quando o GET /reservas o trouxe (Etapa 77); senão o id, como
// antes. Mostrar o id fazia o usuário procurar "#55" numa tela que lista por número.
const requisicaoLabel = (r) => r.requisicao_numero ?? `#${r.requisicao_id ?? '—'}`;

// Texto próprio da tela, não o "Solicite acesso" genérico do bloquearSeNaoPode: a regra aqui é
// sobre DE QUEM é a requisição, e pedir acesso não resolve (Etapa 77, C137).
export const MSG_LIBERAR_RESERVA_REQUISICAO =
  'Só quem pediu a requisição, o almoxarife ou o administrador liberam esta reserva';

// Etapa 77, Fase 5 (F1): quem pediu só libera enquanto a requisição ainda se cancela — depois que
// a separação começa, liberar devolvia o material separado ao disponível e a entrega morria. É a
// lista de status que a máquina do servidor deixa ir para CANCELADO sem condição — desde a Etapa 101 a *Em Separação*
// vazia também cancela, mas o dono não libera ali (STATUS_CANCELAVEIS_SEM_CONDICAO; o teste compara as duas).
export const STATUS_DONO_LIBERA_RESERVA = [
  'RASCUNHO', 'PENDENTE', 'AGUARDANDO_APROVACAO_VALOR', 'APROVADO', 'AGUARDANDO_ESTOQUE',
  'AGUARDANDO_COMPRA', 'PARCIALMENTE_RESERVADA', 'TOTALMENTE_RESERVADA',
];
export const MSG_LIBERAR_RESERVA_EM_SEPARACAO =
  'Esta requisição já está em separação — só o almoxarife ou o administrador liberam a reserva agora';

const ReservasAlmoxarifado = () => {
  const { pode, bloquearSeNaoPode } = useAlmoxPermissoes();
  const { user } = useAuth();

  const [reservas, setReservas] = useState([]);
  const [materiais, setMateriais] = useState([]);
  const [projetos, setProjetos] = useState([]);
  const [ordensServico, setOrdensServico] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [erroProjetos, setErroProjetos] = useState(null);
  const [erroClientes, setErroClientes] = useState(null);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('ATIVA');
  const [materialFilter, setMaterialFilter] = useState('');
  const [projetoFilter, setProjetoFilter] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(FORM_VAZIO);
  const [saving, setSaving] = useState(false);

  const [liberarTarget, setLiberarTarget] = useState(null);
  const [liberarQtd, setLiberarQtd] = useState('');
  const [liberarMotivo, setLiberarMotivo] = useState('');

  const [transferirTarget, setTransferirTarget] = useState(null);
  const [transferirDestino, setTransferirDestino] = useState({ projeto_id: '', os_id: '', os_referencia: '', cliente_id: '', motivo: '' });

  // Etapa 333 (RN-333.19): o ajuste da separacao — a reserva da chegada (OS ou departamento de um item dividido) passa para outro destino
  // do item ou para o estoque. A janela le os destinos do servidor (GET /reservas/:id/destinos-do-ajuste) e manda o ajuste (POST).
  const [ajustarTarget, setAjustarTarget] = useState(null);
  const [ajustarInfo, setAjustarInfo] = useState(null);
  const [ajustarForm, setAjustarForm] = useState({ destino: '', quantidade: '', motivo: '' });

  const [acaoSaving, setAcaoSaving] = useState(false);
  const [extratoMaterialId, setExtratoMaterialId] = useState(null);
  const novoPedidoLista = useUltimoPedido();

  const loadReservas = useCallback(async () => {
    // Etapa 161 (RN-161.02, C396): so a resposta do ultimo pedido mexe na lista (a troca de filtro e as 5 acoes que recarregam)
    const ehUltimo = novoPedidoLista();
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (materialFilter) params.material_id = materialFilter;
      if (projetoFilter) params.projeto_id = projetoFilter;
      const res = await api.get('/almoxarifado/reservas', { params });
      if (!ehUltimo()) return;
      setReservas(res.data || []);
    } catch {
      if (!ehUltimo()) return;
      toast.error('Erro ao carregar reservas');
    } finally {
      if (ehUltimo()) setLoading(false);
    }
  }, [statusFilter, materialFilter, projetoFilter, novoPedidoLista]);

  useEffect(() => {
    (async () => {
      // `/estoque` e não `/materiais`: só ele traz `quantidade_disponivel` calculado pelo
      // servidor (físico − reservado − bloqueado − em inspeção). `/materiais` devolve o
      // físico, e mostrar físico como "disponível" numa tela de RESERVA é o pior lugar
      // possível para esse erro — ofereceria 100 quando 80 já estão reservados. Recalcular a
      // fórmula aqui criaria uma segunda fonte de verdade que divergiria na primeira mudança.
      const [mat, proj, os, cli] = await Promise.all([
        api.get('/almoxarifado/estoque').catch(() => ({ data: [] })),
        // Etapa 156 (RN-156.02, C366): a recusa das duas listas de fora do modulo deixa de virar lista vazia calada — o erro fica guardado
        // e cada seletor que ela alimenta (o filtro, a reserva nova, a transferencia) diz o motivo logo abaixo.
        api.get('/projetos').then((r) => ({ data: r.data, erro: null }), (erro) => ({ data: [], erro })),
        api.get('/almoxarifado/aux/ordens-servico').catch(() => ({ data: [] })),
        api.get('/clientes').then((r) => ({ data: r.data, erro: null }), (erro) => ({ data: [], erro })),
      ]);
      setMateriais(mat.data || []);
      setProjetos(proj.data || []);
      setErroProjetos(proj.erro);
      setOrdensServico(os.data || []);
      setClientes(cli.data || []);
      setErroClientes(cli.erro);
    })();
  }, []);

  useEffect(() => { loadReservas(); }, [loadReservas]);

  const nomeProjeto = (id) => projetos.find((p) => p.id === id)?.nome || (id ? `Projeto #${id}` : null);
  // Etapa 155 (RN-155.01, C367): o cadastro de clientes (GET /api/clientes, SELECT * FROM clientes) nao tem `nome` — tem `razao_social`
  // (NOT NULL, pode ser vazia) e `nome_fantasia`. A tela lia `c.nome`: as opcoes saiam em branco e a coluna dizia "Cliente #<id>".
  const rotuloCliente = (c) => c.razao_social || c.nome_fantasia || `Cliente #${c.id}`;
  const nomeCliente = (id) => {
    const c = clientes.find((x) => x.id === id);
    return c ? rotuloCliente(c) : (id ? `Cliente #${id}` : null);
  };
  // Etapa 155 (RN-155.01, C368): GET /api/almoxarifado/aux/ordens-servico devolve `id, numero_os, status, cliente_nome` — nao ha `numero`
  // nem `codigo`, e toda opcao saia "OS #<id>" (o numero interno). O molde das irmas (Movimentacoes, Sobras): o numero e o cliente, quando ha.
  const rotuloOS = (o) => `${o.numero_os || `OS #${o.id}`}${o.cliente_nome ? ` — ${o.cliente_nome}` : ''}`;
  const numeroDaOS = (id) => ordensServico.find((o) => o.id === id)?.numero_os || `OS #${id}`;

  // Destino da reserva na ordem OS > projeto > cliente, a mesma prioridade que o resto do
  // módulo usa para vínculo (ver vinculoLabel em MovimentacoesAlmoxarifado).
  const destinoLabel = (r) => {
    // Etapa 332 (RN-332.11): a reserva do departamento (chegada de item de pedido dividido) diz de qual departamento e.
    if (r.setor_destino) return `Departamento ${r.setor_destino}`;
    if (r.os_id) return numeroDaOS(r.os_id);
    if (r.os_referencia) return `OS ${r.os_referencia}`;
    if (r.projeto_id) return nomeProjeto(r.projeto_id);
    if (r.cliente_id) return nomeCliente(r.cliente_id);
    return null;
  };

  const formatData = (d) => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR') : null);

  const abrirForm = () => { setForm(FORM_VAZIO); setShowForm(true); };

  const submitReserva = async (e) => {
    e.preventDefault();
    const qtd = parseFloat(form.quantidade);
    if (!form.material_id || !(qtd > 0)) {
      toast.error('Selecione o material e informe uma quantidade maior que zero');
      return;
    }
    setSaving(true);
    try {
      // Só envia o que foi preenchido: id vazio viraria 0/NaN no body e o servidor gravaria
      // um vínculo que não existe.
      const payload = { material_id: Number(form.material_id), quantidade: qtd };
      ['projeto_id', 'os_id', 'cliente_id'].forEach((k) => { if (form[k]) payload[k] = Number(form[k]); });
      ['os_referencia', 'equipamento', 'submontagem', 'observacoes', 'data_necessidade', 'expira_em']
        .forEach((k) => { if (form[k]) payload[k] = form[k]; });

      await api.post('/almoxarifado/reservas', payload);
      toast.success('Reserva criada!');
      setShowForm(false);
      loadReservas();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao criar reserva');
    } finally {
      setSaving(false);
    }
  };

  // Gate do Liberar antes do modal (Etapa 77, RN-10). Duas camadas, como no servidor:
  // `reservar` para tocar em reserva; e, se a reserva é de requisição, ser quem PEDIU a
  // requisição (`requisicao_solicitante_id` — não `solicitante_id`, que nela é o aprovador) ou
  // ter `liberar_reserva_requisicao`. Quem decide é o backend (403); isto só evita digitar o
  // motivo para morrer no servidor, e falha aberto como o hook.
  const podeAbrirLiberar = (r, e) => {
    if (!bloquearSeNaoPode('reservar', e)) return false;
    if (r.origem !== 'REQUISICAO') return true;
    const ehDono = Number(user?.id) === Number(r.requisicao_solicitante_id);
    // Sem `requisicao_status` (servidor antigo) a tela falha aberto, como o hook.
    const aindaCancela = r.requisicao_status == null || STATUS_DONO_LIBERA_RESERVA.includes(r.requisicao_status);
    if (ehDono && aindaCancela) return true;
    if (pode('liberar_reserva_requisicao')) return true;
    if (e?.preventDefault) e.preventDefault();
    toast.error(ehDono ? MSG_LIBERAR_RESERVA_EM_SEPARACAO : MSG_LIBERAR_RESERVA_REQUISICAO);
    return false;
  };

  const abrirLiberar = (r) => {
    setLiberarTarget(r);
    setLiberarQtd('');          // vazio = libera o saldo inteiro
    setLiberarMotivo('');
  };

  const confirmarLiberar = async () => {
    if (!liberarMotivo.trim()) {
      toast.error('Informe o motivo da liberação');
      return;
    }
    const saldo = Number(liberarTarget.saldo ?? 0);
    const parcial = liberarQtd === '' ? null : parseFloat(liberarQtd);
    if (parcial !== null && !(parcial > 0 && parcial <= saldo)) {
      toast.error(`Quantidade deve ficar entre 0 e ${numeroPtBr(saldo)}`);
      return;
    }
    setAcaoSaving(true);
    try {
      const body = { motivo: liberarMotivo.trim() };
      if (parcial !== null) body.quantidade = parcial;
      await api.post(`/almoxarifado/reservas/${liberarTarget.id}/liberar`, body);
      toast.success(parcial !== null ? 'Parte da reserva liberada!' : 'Reserva liberada!');
      setLiberarTarget(null);
      loadReservas();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao liberar reserva');
    } finally {
      setAcaoSaving(false);
    }
  };

  const abrirTransferir = (r) => {
    setTransferirTarget(r);
    setTransferirDestino({
      projeto_id: r.projeto_id || '', os_id: r.os_id || '',
      os_referencia: r.os_referencia || '', cliente_id: r.cliente_id || '', motivo: '',
    });
  };

  const confirmarTransferir = async () => {
    const d = transferirDestino;
    if (!d.projeto_id && !d.os_id && !d.os_referencia && !d.cliente_id) {
      toast.error('Informe ao menos um destino: projeto, OS ou cliente');
      return;
    }
    setAcaoSaving(true);
    try {
      // Manda os quatro campos sempre: o servidor trata `undefined` como "manter" e string
      // vazia como "limpar". Enviar só o preenchido deixaria o dono antigo grudado — trocar
      // de projeto para OS manteria o projeto anterior junto.
      const body = {
        projeto_id: d.projeto_id ? Number(d.projeto_id) : '',
        os_id: d.os_id ? Number(d.os_id) : '',
        os_referencia: d.os_referencia || '',
        cliente_id: d.cliente_id ? Number(d.cliente_id) : '',
      };
      if (d.motivo.trim()) body.motivo = d.motivo.trim();
      await api.put(`/almoxarifado/reservas/${transferirTarget.id}/transferir`, body);
      toast.success('Reserva transferida!');
      setTransferirTarget(null);
      loadReservas();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao transferir reserva');
    } finally {
      setAcaoSaving(false);
    }
  };

  // Etapa 333 (RN-333.11/19): so a reserva que a chegada criou para uma OS ou um departamento (MANUAL, com a nota) se ajusta.
  const ajustavel = (r) => r.origem === 'MANUAL' && !!r.recebimento_id && (!!r.os_id || !!r.setor_destino);
  const chaveDoDestino = (d) => (d.tipo === 'os' ? `os:${d.os_id}` : (d.tipo === 'setor' ? `setor:${d.setor}` : 'estoque'));
  const rotuloDoDestino = (d) => (d.tipo === 'os' ? `OS ${d.numero_os || d.os_id}` : (d.tipo === 'setor' ? `Departamento ${d.setor}` : 'Estoque (livre)'));

  const abrirAjustar = async (r) => {
    setAjustarTarget(r);
    setAjustarInfo(null);
    setAjustarForm({ destino: '', quantidade: String(r.saldo ?? ''), motivo: '' });
    try {
      const res = await api.get(`/almoxarifado/reservas/${r.id}/destinos-do-ajuste`);
      setAjustarInfo(res.data);
      const primeiro = (res.data?.destinos || []).find((d) => d.disponivel);
      if (primeiro) setAjustarForm((f) => ({ ...f, destino: chaveDoDestino(primeiro) }));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao carregar os destinos do ajuste');
      setAjustarTarget(null);
    }
  };

  const confirmarAjustar = async () => {
    const destino = (ajustarInfo?.destinos || []).find((d) => chaveDoDestino(d) === ajustarForm.destino);
    if (!destino) { toast.error('Escolha para onde passar'); return; }
    setAcaoSaving(true);
    try {
      const para = destino.tipo === 'os' ? { tipo: 'os', os_id: destino.os_id }
        : (destino.tipo === 'setor' ? { tipo: 'setor', setor: destino.setor } : { tipo: 'estoque' });
      // a quantidade vai como digitada (virgula vira ponto); a recusa (vazia, zero, acima do saldo) e a literal do servidor
      const res = await api.post(`/almoxarifado/reservas/${ajustarTarget.id}/ajustar-destino`, {
        quantidade: Number(String(ajustarForm.quantidade).replace(',', '.')), para, motivo: ajustarForm.motivo,
      });
      const atendidas = (res.data?.fila || []).length;
      toast.success(atendidas ? `Separação ajustada! ${atendidas === 1 ? '1 requisição recebeu' : `${atendidas} requisições receberam`} o material.` : 'Separação ajustada!');
      setAjustarTarget(null);
      loadReservas();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao ajustar a separação');
    } finally {
      setAcaoSaving(false);
    }
  };

  // Job de expiração. Fica aqui porque é a única tela que mostra o efeito dele; o gate é
  // `configurar` (só ADMINISTRADOR), o mesmo do servidor.
  const processarExpiracao = async () => {
    setAcaoSaving(true);
    try {
      const res = await api.post('/almoxarifado/reservas/processar-expiracao', {});
      const n = res.data?.processadas ?? 0;
      const erros = res.data?.erros?.length ?? 0;
      toast.success(n > 0 ? `${n} reserva(s) expirada(s) e devolvida(s) ao disponível` : 'Nenhuma reserva vencida');
      // O job não aborta o lote quando uma reserva falha — se a tela engolisse `erros`, o
      // saldo preso por ela ficaria invisível justamente para quem rodou o job.
      if (erros > 0) toast.warn(`${erros} reserva(s) não puderam ser expiradas — ver log do servidor`);
      loadReservas();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao processar expiração');
    } finally {
      setAcaoSaving(false);
    }
  };

  const materialSelecionado = materiais.find((m) => m.id === parseInt(form.material_id, 10));

  // Etapa 222 (RN-222.09, .10, B1478): o numero em lote impedido do material escolhido, lido do extrato dele (`lote_impedido`, o
  // `/estoque` nao o traz). `{ materialId, valor }`: so vale para o material que ainda e o escolhido (RN-222.10); `valor` null =
  // buscando, falhou ou o campo nao veio -> o aviso fixo da 221 (B1472).
  const idComLote = showForm && materialSelecionado && Number(materialSelecionado.controle_lote) === 1 ? materialSelecionado.id : null;
  const [impedidoDoForm, setImpedidoDoForm] = useState({ materialId: null, valor: null });
  useEffect(() => {
    if (idComLote == null) return undefined;
    let vivo = true;
    setImpedidoDoForm({ materialId: idComLote, valor: null });
    api.get(`/almoxarifado/materiais/${idComLote}/extrato`).then((res) => {
      const n = res?.data?.material?.lote_impedido;
      if (vivo && n != null && Number.isFinite(Number(n))) setImpedidoDoForm({ materialId: idComLote, valor: Number(n) });
    }, () => {});
    return () => { vivo = false; };
  }, [idComLote]);
  const impedidoConhecido = impedidoDoForm.materialId === idComLote ? impedidoDoForm.valor : null;
  const filtroAtivo = statusFilter !== 'ATIVA' || materialFilter || projetoFilter;

  return (
    <div className="almox-page">
      <div className="almox-header">
        <div>
          <h1>Reservas de Estoque</h1>
          <p>{reservas.length} reserva{reservas.length !== 1 ? 's' : ''}{statusFilter ? ` · ${statusInfo(statusFilter).label.toLowerCase()}` : ''}</p>
        </div>
        <div className="almox-header-actions">
          <button className="btn-almox-secondary" onClick={loadReservas}>
            <FiRefreshCw size={13} /> Atualizar
          </button>
          {pode('configurar') && (
            <button className="btn-almox-secondary" disabled={acaoSaving}
              title="Libera as reservas cujo prazo venceu, devolvendo o saldo ao disponível"
              onClick={processarExpiracao}>
              <FiClock size={13} /> Processar expiração
            </button>
          )}
          <button className="btn-almox-primary"
            title="Segura saldo de um material para um projeto/OS — sai do disponível sem sair do estoque físico"
            onClick={(e) => { if (!bloquearSeNaoPode('reservar', e)) return; abrirForm(); }}>
            <FiPlus size={14} /> Nova Reserva
          </button>
        </div>
      </div>

      {/* Filtros */}
      <div className="almox-filters">
        <select className="almox-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">Todos os status</option>
          {STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <select className="almox-select" value={materialFilter} onChange={(e) => setMaterialFilter(e.target.value)}>
          <option value="">Todos os materiais</option>
          {materiais.map((m) => <option key={m.id} value={m.id}>{m.codigo} — {m.nome}</option>)}
        </select>
        <select className="almox-select" value={projetoFilter} onChange={(e) => setProjetoFilter(e.target.value)}>
          <option value="">Todos os projetos</option>
          {projetos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
        {filtroAtivo && (
          <button className="btn-almox-secondary"
            onClick={() => { setStatusFilter('ATIVA'); setMaterialFilter(''); setProjetoFilter(''); }}>
            Limpar
          </button>
        )}
      </div>
      {/* Etapa 156 (RN-156.02): o filtro "Todos os projetos" nao tem rotulo proprio — o motivo vai logo abaixo da barra. */}
      {erroProjetos && (
        <div className="almox-filtros-aviso" style={{ marginBottom: 8 }}>
          <AvisoDaListaRecusada erro={erroProjetos} nome="projetos" />
        </div>
      )}

      {/* Tabela */}
      <div className="almox-table-container">
        {loading ? <SkeletonTable rows={8} columns={8} /> : reservas.length === 0 ? (
          <div className="almox-empty"><p>Nenhuma reserva encontrada</p></div>
        ) : (
          <table className="almox-table">
            <thead>
              <tr>
                <th>Material</th>
                <th>Reservado</th>
                <th>Consumido</th>
                <th>Saldo</th>
                <th>Status</th>
                <th>Origem / Destino</th>
                <th>Solicitante</th>
                <th>Prazos</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {reservas.map((r) => {
                const s = statusInfo(r.status);
                const destino = destinoLabel(r);
                const un = r.material_unidade || '';
                const saldo = Number(r.saldo ?? 0);
                const usada = Number(r.quantidade_utilizada || 0);
                const ativa = r.status === 'ATIVA';
                const daRequisicao = r.origem === 'REQUISICAO';
                // Vencida só importa enquanto a reserva ainda segura saldo: depois de
                // CONSUMIDA/LIBERADA a data virou histórico e o job não age mais sobre ela.
                const vencida = ativa && r.expira_em && String(r.expira_em).slice(0, 10) < hoje();
                return (
                  <tr key={r.id}>
                    <td>
                      <button type="button" className="almox-link-btn" onClick={() => setExtratoMaterialId(r.material_id)}>
                        {r.material_nome}
                      </button>
                      <div style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>{r.material_codigo}</div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{numeroPtBr(r.quantidade)} {un}</td>
                    <td style={{ whiteSpace: 'nowrap', color: usada > 0 ? 'var(--gmp-text)' : 'var(--gmp-text-light)' }}>
                      {numeroPtBr(usada)} {un}
                    </td>
                    <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{numeroPtBr(saldo)} {un}</td>
                    <td>
                      <span className={`almox-badge almox-badge-${s.cls}`}>{s.label}</span>
                      {vencida && (
                        <span className="almox-badge almox-badge-baixo" style={{ marginLeft: 6, marginTop: 4 }}>
                          VENCIDA
                        </span>
                      )}
                    </td>
                    <td>
                      <span className={`almox-badge almox-badge-${daRequisicao ? 'ajuste' : 'vazio'}`}>
                        {/* O número já começa com o prefixo (REQ-…); só o fallback pelo id leva "REQ ". */}
                        {daRequisicao ? (r.requisicao_numero ?? `REQ ${requisicaoLabel(r)}`) : 'MANUAL'}
                      </span>
                      <div style={{ fontSize: '0.8rem', marginTop: 4 }}>
                        {destino || <span style={{ color: 'var(--gmp-text-light)' }}>—</span>}
                      </div>
                      {/* Etapa 247 (RN-247.07): a reserva com a marca de uma nota (a chegada, a inspeção, a liberação do lote) diz
                          qual — é o estorno dessa nota que a solta. Sem nota, nada. */}
                      {r.recebimento_numero && (
                        <div className="reserva-da-nota" style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>
                          {`Recebimento ${r.recebimento_numero}${r.recebimento_nota_fiscal ? ` · NF ${r.recebimento_nota_fiscal}` : ''}`}
                        </div>
                      )}
                      {(r.equipamento || r.submontagem) && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>
                          {[r.equipamento, r.submontagem].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)' }}>{r.solicitante_nome || '—'}</td>
                    <td style={{ fontSize: '0.78rem', color: 'var(--gmp-text-light)', whiteSpace: 'nowrap' }}>
                      {r.data_necessidade && <div>Necessidade: {formatData(r.data_necessidade)}</div>}
                      {r.expira_em
                        ? <div style={{ color: vencida ? 'var(--gmp-error)' : undefined }}>Expira: {formatData(r.expira_em)}</div>
                        : <div>Sem prazo</div>}
                      {r.status === 'LIBERADA' && r.motivo_liberacao && (
                        <div title={r.motivo_liberacao} style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          Motivo: {r.motivo_liberacao}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="almox-actions">
                        {ativa && saldo > 0 ? (
                          <>
                            <button className="almox-btn-icon" title="Liberar (devolve o saldo ao disponível)"
                              onClick={(e) => { if (!podeAbrirLiberar(r, e)) return; abrirLiberar(r); }}>
                              <FiUnlock />
                            </button>
                            {/* Reserva de requisição não se transfere: o servidor recusa com 400 (o
                                destino dela é a requisição). O botão some em vez de abrir um modal
                                que morre no servidor. */}
                            {/* Etapa 332 (RN-332.10): a do departamento tambem nao (o servidor recusa com 400). */}
                            {/* Etapa 333 (RN-333.19): a reserva da chegada para OS/departamento passa para outro destino do item. */}
                            {ajustavel(r) && (
                              <button className="almox-btn-icon" title="Ajustar a separação (passar para outro destino do item)"
                                onClick={(e) => { if (!bloquearSeNaoPode('ajustar_separacao', e)) return; abrirAjustar(r); }}>
                                <FiRepeat />
                              </button>
                            )}
                            {!daRequisicao && !r.setor_destino && (
                              <button className="almox-btn-icon" title="Transferir para outro projeto/OS (não move saldo)"
                                onClick={(e) => { if (!bloquearSeNaoPode('reservar_outra_os', e)) return; abrirTransferir(r); }}>
                                <FiShuffle />
                              </button>
                            )}
                          </>
                        ) : (
                          <span style={{ color: 'var(--gmp-text-light)' }}>—</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal — nova reserva */}
      {showForm && (
        <div className="almox-modal-overlay" onClick={() => setShowForm(false)}>
          <div className="almox-modal" onClick={(e) => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>🔒 Nova Reserva</h2>
              <button className="almox-modal-close" onClick={() => setShowForm(false)}>✕</button>
            </div>
            <form onSubmit={submitReserva}>
              <div className="almox-modal-body">
                <div className="almox-form-grid">
                  <div className="almox-field almox-form-full">
                    <label className="almox-label">Material<span className="required">*</span></label>
                    <select className="almox-form-select" value={form.material_id} required
                      onChange={(e) => setForm((f) => ({ ...f, material_id: e.target.value }))}>
                      <option value="">Selecionar material...</option>
                      {materiais.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.codigo} — {m.nome} (Disponível: {numeroPtBr(m.quantidade_disponivel)} {m.unidade}){sufixoLoteImpedido(m)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">Quantidade<span className="required">*</span></label>
                    <input className="almox-input" type="number" min="0" step="any" required
                      value={form.quantidade}
                      onChange={(e) => setForm((f) => ({ ...f, quantidade: e.target.value }))} />
                    {materialSelecionado && (
                      <small style={{ color: 'var(--gmp-text-light)' }}>
                        Disponível: {numeroPtBr(materialSelecionado.quantidade_disponivel)} {materialSelecionado.unidade}
                      </small>
                    )}
                    {/* Etapa 221 (RN-221.10, B1472): o servidor nao deixa reservar peca de lote impedido; o "Disponivel" acima ainda a
                        conta (C481), entao a tela avisa — so para material com controle de lote. */}
                    {/* Etapa 222 (RN-222.09, B1478): com o numero do extrato, ele no lugar do aviso fixo; com 0, nada. */}
                    {idComLote != null && impedidoConhecido == null && (
                      <small className="almox-reserva-aviso-lote" style={{ display: 'block', color: 'var(--gmp-text-light)' }}>
                        {AVISO_LOTE_IMPEDIDO_RESERVA}
                      </small>
                    )}
                    {idComLote != null && impedidoConhecido > 0 && (
                      <small className="almox-reserva-aviso-lote" style={{ display: 'block', color: 'var(--gmp-error)' }}>
                        {avisoLoteImpedidoComNumero(impedidoConhecido, materialSelecionado.unidade)}
                      </small>
                    )}
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">Projeto</label>
                    <select className="almox-form-select" value={form.projeto_id}
                      onChange={(e) => setForm((f) => ({ ...f, projeto_id: e.target.value }))}>
                      <option value="">—</option>
                      {projetos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                    </select>
                    <AvisoDaListaRecusada erro={erroProjetos} nome="projetos" />
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">Ordem de Serviço</label>
                    <select className="almox-form-select" value={form.os_id}
                      onChange={(e) => setForm((f) => ({ ...f, os_id: e.target.value }))}>
                      <option value="">—</option>
                      {ordensServico.map((o) => (
                        <option key={o.id} value={o.id}>{rotuloOS(o)}</option>
                      ))}
                    </select>
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">Cliente</label>
                    <select className="almox-form-select" value={form.cliente_id}
                      onChange={(e) => setForm((f) => ({ ...f, cliente_id: e.target.value }))}>
                      <option value="">—</option>
                      {clientes.map((c) => <option key={c.id} value={c.id}>{rotuloCliente(c)}</option>)}
                    </select>
                    <AvisoDaListaRecusada erro={erroClientes} nome="clientes" />
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">Equipamento</label>
                    <input className="almox-input" value={form.equipamento}
                      onChange={(e) => setForm((f) => ({ ...f, equipamento: e.target.value }))} />
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">Submontagem</label>
                    <input className="almox-input" value={form.submontagem}
                      onChange={(e) => setForm((f) => ({ ...f, submontagem: e.target.value }))} />
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">Data de necessidade</label>
                    <input className="almox-input" type="date" value={form.data_necessidade}
                      onChange={(e) => setForm((f) => ({ ...f, data_necessidade: e.target.value }))} />
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">Expira em</label>
                    <input className="almox-input" type="date" value={form.expira_em}
                      onChange={(e) => setForm((f) => ({ ...f, expira_em: e.target.value }))} />
                    <small style={{ color: 'var(--gmp-text-light)' }}>
                      Em branco: usa a configuração de validade, se houver; sem ela a reserva não expira.
                    </small>
                  </div>
                  <div className="almox-field almox-form-full">
                    <label className="almox-label">Observações</label>
                    <textarea className="almox-input" rows={2} value={form.observacoes}
                      onChange={(e) => setForm((f) => ({ ...f, observacoes: e.target.value }))} />
                  </div>
                </div>
              </div>
              <div className="almox-modal-footer">
                <button type="button" className="btn-almox-secondary" onClick={() => setShowForm(false)}>Cancelar</button>
                <button type="submit" className="btn-almox-primary" disabled={saving}>
                  {saving ? 'Reservando...' : 'Reservar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal — liberar */}
      {liberarTarget && (
        <div className="almox-modal-overlay" onClick={() => setLiberarTarget(null)}>
          <div className="almox-modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>Liberar reserva</h2>
              <button className="almox-modal-close" onClick={() => setLiberarTarget(null)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ marginTop: 0 }}>
                <strong>{liberarTarget.material_nome}</strong> — saldo reservado{' '}
                <strong>{numeroPtBr(liberarTarget.saldo)} {liberarTarget.material_unidade}</strong>
              </p>
              {liberarTarget.origem === 'REQUISICAO' && (
                <div className="almox-badge almox-badge-baixo" style={{ display: 'block', padding: '8px 10px', marginBottom: 12, lineHeight: 1.4 }}>
                  Esta reserva pertence à requisição {requisicaoLabel(liberarTarget)}. Liberar
                  devolve o saldo ao disponível geral e a entrega dessa requisição volta a disputar
                  estoque com as demais.
                </div>
              )}
              <div className="almox-field">
                <label className="almox-label">Quantidade a liberar</label>
                <input className="almox-input" type="number" min="0" step="any"
                  placeholder={`Tudo (${numeroPtBr(liberarTarget.saldo)})`}
                  value={liberarQtd} onChange={(e) => setLiberarQtd(e.target.value)} />
                <small style={{ color: 'var(--gmp-text-light)' }}>Em branco libera o saldo inteiro.</small>
              </div>
              <div className="almox-field">
                <label className="almox-label">Motivo<span className="required">*</span></label>
                <textarea className="almox-input" rows={2} value={liberarMotivo}
                  onChange={(e) => setLiberarMotivo(e.target.value)}
                  placeholder="Por que esta reserva está sendo liberada?" />
              </div>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setLiberarTarget(null)}>Cancelar</button>
              <button className="btn-almox-primary" disabled={acaoSaving} onClick={confirmarLiberar}>
                {acaoSaving ? 'Liberando...' : 'Liberar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal — transferir */}
      {transferirTarget && (
        <div className="almox-modal-overlay" onClick={() => setTransferirTarget(null)}>
          <div className="almox-modal" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>Transferir reserva</h2>
              <button className="almox-modal-close" onClick={() => setTransferirTarget(null)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ marginTop: 0 }}>
                <strong>{transferirTarget.material_nome}</strong> — {numeroPtBr(transferirTarget.saldo)} {transferirTarget.material_unidade}
                {' '}atualmente em <strong>{destinoLabel(transferirTarget) || 'sem destino'}</strong>.
              </p>
              <p style={{ fontSize: '0.82rem', color: 'var(--gmp-text-light)', marginTop: 0 }}>
                Troca o dono da reserva. Nenhum saldo se move — o material continua reservado,
                só passa a responder por outro projeto/OS.
              </p>
              <div className="almox-form-grid">
                <div className="almox-field">
                  <label className="almox-label">Projeto</label>
                  <select className="almox-form-select" value={transferirDestino.projeto_id}
                    onChange={(e) => setTransferirDestino((d) => ({ ...d, projeto_id: e.target.value }))}>
                    <option value="">—</option>
                    <OpcaoForaDaLista valor={transferirDestino.projeto_id} lista={projetos} rotulo="Projeto" />
                    {projetos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                  </select>
                  <AvisoDaListaRecusada erro={erroProjetos} nome="projetos" />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Ordem de Serviço</label>
                  <select className="almox-form-select" value={transferirDestino.os_id}
                    onChange={(e) => setTransferirDestino((d) => ({ ...d, os_id: e.target.value }))}>
                    <option value="">—</option>
                    {ordensServico.map((o) => (
                      <option key={o.id} value={o.id}>{rotuloOS(o)}</option>
                    ))}
                  </select>
                </div>
                <div className="almox-field">
                  <label className="almox-label">Referência de OS (texto)</label>
                  <input className="almox-input" value={transferirDestino.os_referencia}
                    onChange={(e) => setTransferirDestino((d) => ({ ...d, os_referencia: e.target.value }))} />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Cliente</label>
                  <select className="almox-form-select" value={transferirDestino.cliente_id}
                    onChange={(e) => setTransferirDestino((d) => ({ ...d, cliente_id: e.target.value }))}>
                    <option value="">—</option>
                    <OpcaoForaDaLista valor={transferirDestino.cliente_id} lista={clientes} rotulo="Cliente" />
                    {clientes.map((c) => <option key={c.id} value={c.id}>{rotuloCliente(c)}</option>)}
                  </select>
                  <AvisoDaListaRecusada erro={erroClientes} nome="clientes" />
                </div>
                <div className="almox-field almox-form-full">
                  <label className="almox-label">Motivo</label>
                  <input className="almox-input" value={transferirDestino.motivo}
                    onChange={(e) => setTransferirDestino((d) => ({ ...d, motivo: e.target.value }))}
                    placeholder="Fica registrado na auditoria da reserva" />
                </div>
              </div>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setTransferirTarget(null)}>Cancelar</button>
              <button className="btn-almox-primary" disabled={acaoSaving} onClick={confirmarTransferir}>
                {acaoSaving ? 'Transferindo...' : 'Transferir'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal — ajustar a separação (Etapa 333, RN-333.19) */}
      {ajustarTarget && (
        <div className="almox-modal-overlay" onClick={() => setAjustarTarget(null)}>
          <div className="almox-modal" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>Ajustar a separação</h2>
              <button className="almox-modal-close" onClick={() => setAjustarTarget(null)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ marginTop: 0 }}>
                <strong>{ajustarTarget.material_nome}</strong> — {numeroPtBr(ajustarTarget.saldo)} {ajustarTarget.material_unidade}
                {' '}reservado para <strong>{destinoLabel(ajustarTarget) || 'sem destino'}</strong>
                {ajustarTarget.recebimento_numero ? <> (recebimento {ajustarTarget.recebimento_numero})</> : null}.
              </p>
              <p style={{ fontSize: '0.82rem', color: 'var(--gmp-text-light)', marginTop: 0 }}>
                Passa parte (ou tudo) para outra OS ou departamento do mesmo item do pedido, ou devolve ao estoque. Se a OS ou o
                departamento de destino tem requisição esperando, ela recebe primeiro.
              </p>
              {!ajustarInfo ? <p>Carregando destinos...</p> : (
                <div className="almox-form-grid">
                  <div className="almox-field almox-form-full">
                    <label className="almox-label">Passar para</label>
                    <select className="almox-form-select" value={ajustarForm.destino}
                      onChange={(e) => setAjustarForm((f) => ({ ...f, destino: e.target.value }))}>
                      <option value="">—</option>
                      {(ajustarInfo.destinos || []).map((d) => (
                        <option key={chaveDoDestino(d)} value={chaveDoDestino(d)} disabled={!d.disponivel}>
                          {rotuloDoDestino(d)}{!d.disponivel && d.motivo ? ` — ${d.motivo}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">Quantidade</label>
                    <input className="almox-input" value={ajustarForm.quantidade}
                      onChange={(e) => setAjustarForm((f) => ({ ...f, quantidade: e.target.value }))} />
                  </div>
                  <div className="almox-field almox-form-full">
                    <label className="almox-label">Motivo</label>
                    <input className="almox-input" value={ajustarForm.motivo}
                      onChange={(e) => setAjustarForm((f) => ({ ...f, motivo: e.target.value }))}
                      placeholder="Fica registrado na auditoria da reserva" />
                  </div>
                </div>
              )}
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setAjustarTarget(null)}>Cancelar</button>
              <button className="btn-almox-primary" disabled={acaoSaving || !ajustarInfo} onClick={confirmarAjustar}>
                {acaoSaving ? 'Ajustando...' : 'Ajustar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {extratoMaterialId && (
        <ExtratoMaterialModal materialId={extratoMaterialId} onClose={() => setExtratoMaterialId(null)} />
      )}
    </div>
  );
};

export default ReservasAlmoxarifado;
