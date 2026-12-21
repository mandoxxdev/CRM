import React, { useState, useEffect, useCallback, useRef } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { FiCornerUpLeft, FiPaperclip, FiRefreshCw } from 'react-icons/fi';
import { SkeletonTable } from '../SkeletonLoader';
import AnexosModal from './AnexosModal';
import { useAlmoxPermissoes } from '../../hooks/useAlmoxPermissoes';
import { formatarInstanteDoBanco } from './instanteDoBanco';
import { numeroPtBr } from './quantidadeDoMovimento'; // Etapa 298 (RN-298.03, B1702): a fracao com virgula
import { tipoDoMovimento } from './tiposDeMovimento'; // Etapa 298 (RN-298.03): o nome do tipo, nao o codigo
import { useTiposObrigatorios, mensagemMotivoObrigatorio, MARCACAO_DEVOLUCAO } from './motivoObrigatorio'; // Etapa 360 (RN-360.06)
import { useFiltrosDaLista, FiltrosDaLista } from './FiltrosDaLista'; // Etapa 377 (RN-377.03)
import useUltimoPedido from '../../hooks/useUltimoPedido';
import './Almoxarifado.css';

/**
 * Tela de devoluções (Etapa 7, Task 7).
 *
 * `POST /devolucoes` existia desde sempre sem nenhuma tela — só era alcançável por chamada direta
 * à API. O fluxo desta tela é material → saídas daquele material → devolver com herança de lote, e
 * não cabia no formulário genérico de Movimentações (por isso `DEVOLUCAO` saiu de lá na Task 6:
 * registrar ali criava movimentação solta e nenhum registro de devolução).
 *
 * Começar pelo MATERIAL, e não pela requisição, é decisão do design: pela requisição não se
 * alcança saída manual sem requisição, e SAIDA_PRODUCAO/MONTAGEM/ASSISTENCIA existem exatamente
 * para isso.
 *
 * A sugestão condição→destino vive SÓ aqui. O backend aceita qualquer combinação de propósito —
 * uma regra rígida no motor criaria um caso sem saída (material bom que precisa ir para inspeção
 * por outro motivo). A sugestão guia quem está aprendendo sem travar o caso fora da regra.
 */

// A lista que `returnService.MOTIVOS` já exporta no servidor, com rótulo legível.
const MOTIVOS = [
  { value: 'SOBRA_PROJETO', label: 'Sobra de projeto' },
  { value: 'NAO_UTILIZADO', label: 'Não utilizado' },
  { value: 'ITEM_ERRADO', label: 'Item errado' },
  { value: 'DANIFICADO', label: 'Danificado' },
  { value: 'RECUPERAVEL', label: 'Recuperável' },
  { value: 'SUCATA', label: 'Sucata' },
];

const CONDICOES = [
  { value: 'BOA', label: 'Boa', destino: 'ESTOQUE' },
  { value: 'SUSPEITA', label: 'Suspeita', destino: 'QUARENTENA' },
  { value: 'DANIFICADA', label: 'Danificada', destino: 'SUCATA' },
];

const DESTINOS = [
  { value: 'ESTOQUE', label: 'Estoque', cls: 'ok', ajuda: 'Volta ao saldo disponível.' },
  { value: 'QUARENTENA', label: 'Quarentena', cls: 'baixo', ajuda: 'Volta ao saldo, mas bloqueado até a inspeção decidir.' },
  { value: 'SUCATA', label: 'Sucata', cls: 'critico', ajuda: 'Entra e sai: o saldo não muda e o descarte fica no livro.' },
  { value: 'RETRABALHO', label: 'Retrabalho', cls: 'vazio', ajuda: 'Só registra no livro — não altera saldo nenhum.' },
];
const destinoInfo = (d) => DESTINOS.find((x) => x.value === d) || { label: d || '—', cls: 'vazio', ajuda: '' };

// Decisão 10 do design: devolução com série cobre só ESTOQUE e QUARENTENA. Para sucatear peça
// serializada devolvida, o caminho é devolver ao estoque e depois baixar em Movimentações, que
// tem seletor de série. A tela explica isso em vez de deixar o envio falhar no servidor.
const DESTINOS_COM_SERIE = ['ESTOQUE', 'QUARENTENA'];

const FORM_VAZIO = {
  material_id: '', movimentacao_saida_id: '', quantidade: '', motivo: '',
  condicao: '', destino: 'ESTOQUE', observacoes: '', lote_id: '', series: [], seriesTexto: '',
  // Etapa 347 (RN-347.08): o motivo da lista (opcional) — '' = nenhum; senão o id do cadastro.
  motivo_id: '',
};

// Etapa 161 (C397, residuo do r1): o `created_at` da devolucao e o da saida de origem (movimentacao) e um CURRENT_TIMESTAMP (UTC, sem fuso) — o `new Date(texto)` o lia como hora local
// e, das 21h a meia-noite, o ato de hoje aparecia com o dia de amanha. So a data, como antes.
const formatData = (d) => formatarInstanteDoBanco(d);

// Etapa 204 (B1364, B1366): o tamanho da página da lista de entregas. Quem decide é o servidor
// (`listarSaidasElegiveis` em server/services/almoxarifado/returnService.js, `limite = 30`); a tela só deduz "há mais" da
// página cheia. Mudar um sem o outro faz o botão "Carregar entregas mais antigas" sumir cedo ou sobrar.
const PAGINA_SAIDAS = 30;
// temMais: a última página veio cheia; fim: um clique trouxe menos de 30 (inclusive 0); ultimoId: o cursor — o id da
// última linha da RESPOSTA anterior, não do array sem repetição (Fase 2 da 204).
// semResultado (Etapa 253): a busca aplicada voltou vazia na primeira página.
const PAGINACAO_VAZIA = { temMais: false, fim: false, carregando: false, ultimoId: null, semResultado: false };
// Etapa 253 (C477, RN-253.06): o parâmetro da busca na URL da lista — vazio quando não há busca aplicada.
const paramBusca = (busca) => (busca ? `&busca=${encodeURIComponent(busca)}` : '');

const DevolucoesAlmoxarifado = () => {
  const { bloquearSeNaoPode } = useAlmoxPermissoes();
  const [devolucoes, setDevolucoes] = useState([]);
  const [materiais, setMateriais] = useState([]);
  const [saidas, setSaidas] = useState([]);
  const [paginacao, setPaginacao] = useState(PAGINACAO_VAZIA);
  // Etapa 204 (RN-204.07): a geração da lista. Cada troca de material (inclusive para vazio) a incrementa; o "carregar
  // mais" guarda a sua antes do GET e descarta then/catch se ela mudou — senão a resposta atrasada do material anterior
  // (ou do mesmo material numa abertura anterior) entraria na lista atual.
  const geracaoSaidas = useRef(0);
  // Etapa 253 (C477, RN-253.06): o texto digitado no campo e a busca aplicada (a que a lista usa). Só "Buscar" (ou Enter) aplica;
  // trocar de material ou abrir a janela limpa as duas.
  const [buscaTexto, setBuscaTexto] = useState('');
  const [buscaAplicada, setBuscaAplicada] = useState('');
  const [lotes, setLotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(FORM_VAZIO);
  // Etapa 34: guarda o OBJETO da devolução — o subtítulo do modal mostra material e data.
  const [anexosDevolucao, setAnexosDevolucao] = useState(null);
  // Etapa 347 (RN-347.08): os motivos ativos do cadastro que servem a DEVOLUCAO (buscados ao abrir a janela).
  const [motivosDaLista, setMotivosDaLista] = useState([]);
  // Etapa 360 (RN-360.06, B1782): a busca da lista chegou (mesmo vazia)? Só então a lista vazia trava a devolução marcada como obrigatória;
  // a busca que falha deixa o formulário de antes e o servidor decide (B1725).
  const [motivosDaListaOk, setMotivosDaListaOk] = useState(false);
  const tiposObrigDevolucao = useTiposObrigatorios(showModal);
  const devolucaoObrigatoria = tiposObrigDevolucao.includes(MARCACAO_DEVOLUCAO);
  const devolucaoSemMotivoAtivo = devolucaoObrigatoria && motivosDaListaOk && motivosDaLista.length === 0;

  const materialSelecionado = materiais.find((m) => m.id === parseInt(form.material_id, 10));
  const saidaSelecionada = saidas.find((s) => String(s.id) === String(form.movimentacao_saida_id));
  const maxDevolvivel = saidaSelecionada ? saidaSelecionada.saldo_devolvivel : null;
  const loteHerdado = saidaSelecionada && saidaSelecionada.lote_id ? saidaSelecionada : null;
  const precisaSeletorDeLote = materialSelecionado?.controle_lote === 1 && !loteHerdado;
  const aceitaSerie = materialSelecionado?.controle_serie === 1 && DESTINOS_COM_SERIE.includes(form.destino);

  // Etapa 377 (D (353) 3, RN-377.03, B1863): o material pelo codigo ou nome e o periodo, filtrados no servidor. So a resposta do ultimo
  // filtro mexe na lista; o periodo invertido deixa a lista de antes, com o aviso.
  const filtrosLista = useFiltrosDaLista();
  // Etapa 377 (D (353) 3): o motivo da lista — os do cadastro que servem a devolucao, inclusive os desativados (linhas antigas).
  const [motivoFiltro, setMotivoFiltro] = useState('');
  const [motivosDoFiltro, setMotivosDoFiltro] = useState([]);
  const chaveLista = JSON.stringify(filtrosLista.params && (motivoFiltro ? { ...filtrosLista.params, motivo_id: motivoFiltro } : filtrosLista.params));
  const novoPedidoLista = useUltimoPedido();
  const loadDevolucoes = useCallback(async () => {
    const params = JSON.parse(chaveLista);
    if (!params) return;
    const ehUltimo = novoPedidoLista();
    setLoading(true);
    try {
      const res = Object.keys(params).length
        ? await api.get('/almoxarifado/devolucoes', { params })
        : await api.get('/almoxarifado/devolucoes');
      if (!ehUltimo()) return;
      setDevolucoes(res.data || []);
    } catch (e) {
      if (!ehUltimo()) return;
      toast.error(e.response?.data?.error || 'Erro ao carregar devoluções');
    } finally {
      if (ehUltimo()) setLoading(false);
    }
  }, [chaveLista, novoPedidoLista]);

  useEffect(() => {
    api.get('/almoxarifado/materiais').then((res) => setMateriais(res.data || [])).catch(() => setMateriais([]));
    api.get('/almoxarifado/motivos-movimentacao?todos=1')
      .then((res) => setMotivosDoFiltro((Array.isArray(res.data) ? res.data : []).filter((m) => (m.tipos || []).includes('DEVOLUCAO'))))
      .catch(() => setMotivosDoFiltro([]));
  }, []);
  useEffect(() => { loadDevolucoes(); }, [loadDevolucoes]);

  // Guarda `cancelado` (molde de LotesAlmoxarifado): trocar de material antes da resposta chegar
  // precisa descartá-la, senão a lista de saídas do material anterior pinta a do atual.
  useEffect(() => {
    geracaoSaidas.current += 1;
    setPaginacao(PAGINACAO_VAZIA);
    if (!form.material_id) { setSaidas([]); return undefined; }
    let cancelado = false;
    api.get(`/almoxarifado/devolucoes/saidas-elegiveis?material_id=${form.material_id}${paramBusca(buscaAplicada)}`)
      .then((res) => {
        if (cancelado) return;
        const linhas = res.data || [];
        setSaidas(linhas);
        setPaginacao({
          ...PAGINACAO_VAZIA,
          temMais: linhas.length >= PAGINA_SAIDAS,
          ultimoId: linhas.length ? linhas[linhas.length - 1].id : null,
          semResultado: !!buscaAplicada && linhas.length === 0,
        });
      })
      .catch((err) => {
        if (cancelado) return;
        // Etapa 253 (RN-253.06): a recusa da busca (data inválida, longa demais) diz o porquê; a lista fica como estava.
        if (buscaAplicada) { toast.error(err.response?.data?.error || 'Erro ao buscar entregas'); return; }
        setSaidas([]);
      });
    return () => { cancelado = true; };
  }, [form.material_id, buscaAplicada]);

  // Etapa 253 (RN-253.06): aplicar a busca recarrega a lista e limpa a entrega escolhida (e as séries dela) — a escolhida pode não
  // estar no resultado, e o formulário mandaria uma entrega que a pessoa não está vendo.
  const aplicarBusca = (texto) => {
    const t = String(texto || '').trim();
    setBuscaTexto(t);
    setBuscaAplicada(t);
    setForm((f) => ({ ...f, movimentacao_saida_id: '', series: [] }));
  };

  // Etapa 204 (C465, B1363): a página seguinte, pelo cursor `antes_de`. As novas entram no fim, sem repetir id; a
  // escolha do campo fica (o `<select>` seleciona por String(s.id) no mesmo array). Falha não apaga a lista (RN-204.08).
  const carregarMaisAntigas = async () => {
    const geracao = geracaoSaidas.current;
    const antes = paginacao.ultimoId;
    setPaginacao((p) => ({ ...p, carregando: true }));
    try {
      const res = await api.get(
        `/almoxarifado/devolucoes/saidas-elegiveis?material_id=${form.material_id}&antes_de=${antes}${paramBusca(buscaAplicada)}`);
      if (geracao !== geracaoSaidas.current) return;
      const novas = res.data || [];
      setSaidas((atual) => {
        const vistos = new Set(atual.map((s) => String(s.id)));
        return [...atual, ...novas.filter((s) => !vistos.has(String(s.id)))];
      });
      setPaginacao({
        temMais: novas.length >= PAGINA_SAIDAS,
        fim: novas.length < PAGINA_SAIDAS,
        carregando: false,
        ultimoId: novas.length ? novas[novas.length - 1].id : antes,
        semResultado: false,
      });
    } catch (e) {
      if (geracao !== geracaoSaidas.current) return;
      toast.error('Erro ao carregar entregas mais antigas');
      setPaginacao((p) => ({ ...p, carregando: false }));
    }
  };

  useEffect(() => {
    if (!form.material_id) { setLotes([]); return undefined; }
    let cancelado = false;
    api.get(`/almoxarifado/materiais/${form.material_id}/lotes?com_saldo=1`)
      .then((res) => { if (!cancelado) setLotes(res.data || []); })
      .catch(() => { if (!cancelado) setLotes([]); });
    return () => { cancelado = true; };
  }, [form.material_id]);

  const abrirModal = (e) => {
    if (!bloquearSeNaoPode('movimentar', e)) return;
    setForm(FORM_VAZIO);
    setBuscaTexto('');
    setBuscaAplicada('');
    setShowModal(true);
    // Etapa 347 (RN-347.08): os motivos do cadastro que servem a DEVOLUCAO. Lista vazia ou busca que falha → sem o campo (o
    // formulário de antes). O código fixo (Motivo) continua obrigatório; este é só o complemento.
    setMotivosDaLista([]);
    setMotivosDaListaOk(false);
    api.get('/almoxarifado/motivos-movimentacao?tipo=DEVOLUCAO')
      .then((res) => { setMotivosDaLista(Array.isArray(res.data) ? res.data : []); setMotivosDaListaOk(true); })
      .catch(() => setMotivosDaLista([]));
  };

  // Condição SUGERE o destino (decisão 6). Trocar a condição repropõe; trocar o destino direto
  // manda — a sugestão nunca desfaz uma escolha explícita, porque quem decide o destino é quem
  // está com a peça na mão.
  const escolherCondicao = (valor) => {
    const sugestao = CONDICOES.find((c) => c.value === valor);
    setForm((f) => ({ ...f, condicao: valor, destino: sugestao ? sugestao.destino : f.destino }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const quantidade = parseFloat(form.quantidade);
    if (!form.material_id || !quantidade || quantidade <= 0) {
      toast.error('Selecione o material e informe a quantidade');
      return;
    }
    if (!form.motivo) { toast.error('Informe o motivo da devolução'); return; }
    // Etapa 360 (RN-360.06): a devolução marcada como obrigatória não sai sem o motivo da lista — a frase do servidor, sem enviar.
    if (devolucaoSemMotivoAtivo) { toast.error(mensagemMotivoObrigatorio.semMotivo(MARCACAO_DEVOLUCAO)); return; }
    if (devolucaoObrigatoria && motivosDaLista.length > 0 && !form.motivo_id) {
      toast.error(mensagemMotivoObrigatorio.exige(MARCACAO_DEVOLUCAO));
      return;
    }
    // O servidor é a autoridade sobre o limite (validarSaidaOriginal). Esta checagem só evita a
    // ida a ele quando o resultado já é sabido.
    if (maxDevolvivel !== null && quantidade > maxDevolvivel) {
      toast.error(`Esta entrega ainda aceita ${numeroPtBr(maxDevolvivel)} de devolução`);
      return;
    }
    if (precisaSeletorDeLote && !form.lote_id) {
      toast.error('Material com controle por lote: informe de qual lote é a devolução');
      return;
    }
    const seriesFinal = saidaSelecionada
      ? form.series
      : String(form.seriesTexto || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (aceitaSerie && seriesFinal.length !== quantidade) {
      toast.error('Selecione exatamente a quantidade de séries informada');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        material_id: Number(form.material_id),
        quantidade,
        motivo: form.motivo,
        destino: form.destino,
      };
      if (form.condicao) payload.condicao = form.condicao;
      if (form.observacoes) payload.observacoes = form.observacoes;
      // Etapa 347 (RN-347.08): só quando escolhido — sem escolher, o envio de antes.
      if (form.motivo_id) payload.motivo_id = Number(form.motivo_id);
      if (form.movimentacao_saida_id) payload.movimentacao_saida_id = Number(form.movimentacao_saida_id);
      if (precisaSeletorDeLote && form.lote_id) payload.lote_id = Number(form.lote_id);
      if (aceitaSerie) payload.series = seriesFinal;

      await api.post('/almoxarifado/devolucoes', payload);
      toast.success('Devolução registrada!');
      setShowModal(false);
      loadDevolucoes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao registrar devolução');
    } finally {
      setSaving(false);
    }
  };

  const rotuloSaida = (s) => {
    const partes = [formatData(s.created_at), tipoDoMovimento(s.tipo).label, `${numeroPtBr(s.quantidade)} un`];
    // Etapa 253 (Fase 2, achado 8): a OS aparece também quando há requisição — a busca "OS 12" acha as duas, e a linha tem de mostrar
    // por que casou.
    if (s.requisicao_numero) partes.push(s.requisicao_numero);
    if (s.os_id) partes.push(`OS ${s.os_id}`);
    if (s.usuario_nome) partes.push(s.usuario_nome);
    if (s.lote) partes.push(`lote ${s.lote}`);
    // Etapa 121 (C253): o que voltou ao estoque por uma entrada que não cita esta saída (Entrada avulsa, devolução avulsa)
    // já não se devolve — sem dizer isso, a saída zerada apareceria como "já devolvido por inteiro" sem devolução nenhuma.
    const reentrada = Number(s.quantidade_reentrada) || 0;
    // Etapa 271 (RN-271.03, C553): o que uma exclusão da requisição interrompida no meio já devolveu desta entrega — a mesma conta
    // do servidor; sem a frase, a entrega zerada pela exclusão apareceria como "já devolvido por inteiro".
    const pelaExclusao = Number(s.quantidade_exclusao) || 0;
    const porFora = reentrada > 0 || pelaExclusao > 0;
    if (s.saldo_devolvivel > 0) partes.push(`devolvível ${numeroPtBr(s.saldo_devolvivel)}`);
    else if (!porFora) partes.push('já devolvido por inteiro');
    // Fase 2 da 121 (I5): com devolução também, as duas partes — senão o "devolvido" some do rótulo e a conta não fecha.
    if (porFora && Number(s.quantidade_devolvida) > 0) partes.push(`devolvido ${numeroPtBr(s.quantidade_devolvida)}`);
    if (reentrada > 0) partes.push(`${numeroPtBr(reentrada)} já ${reentrada > 1 ? 'voltaram' : 'voltou'} ao estoque por outra entrada`);
    if (pelaExclusao > 0) {
      partes.push(`${numeroPtBr(pelaExclusao)} já ${pelaExclusao > 1 ? 'voltaram' : 'voltou'} ao estoque pela exclusão interrompida da requisição`);
    }
    return partes.join(' · ');
  };

  return (
    <div className="almox-page">
      <div className="almox-header">
        <div>
          <h1><FiCornerUpLeft size={20} /> Devoluções</h1>
          <p>Material que voltou do chão de fábrica, ligado à entrega que o originou.</p>
        </div>
        <div className="almox-header-actions">
          <button className="btn-almox-secondary" onClick={loadDevolucoes}>
            <FiRefreshCw size={13} /> Atualizar
          </button>
          <button className="btn-almox-primary" onClick={abrirModal}>Nova Devolução</button>
        </div>
      </div>

      <FiltrosDaLista f={filtrosLista} outrosAtivos={!!motivoFiltro} onLimpar={() => setMotivoFiltro('')}>
        {motivosDoFiltro.length > 0 && (
          <select className="almox-select" aria-label="Filtrar por motivo da lista" value={motivoFiltro}
            onChange={(e) => setMotivoFiltro(e.target.value)}>
            <option value="">Todos os motivos da lista</option>
            {motivosDoFiltro.map((m) => (
              <option key={m.id} value={String(m.id)}>{m.nome}{Number(m.ativo) === 0 ? ' (desativado)' : ''}</option>
            ))}
          </select>
        )}
      </FiltrosDaLista>

      <div className="almox-table-container">
        {loading ? <SkeletonTable rows={6} columns={10} /> : devolucoes.length === 0 ? (
          <div className="almox-empty"><p>{filtrosLista.ativo || motivoFiltro ? 'Nenhuma devolução com esses filtros.' : 'Nenhuma devolução registrada'}</p></div>
        ) : (
          <table className="almox-table">
            <thead>
              <tr>
                <th>Data</th><th>Material</th><th>Qtd</th><th>Motivo</th>
                {/* Etapa 353 (RN-353.04, B1759): o motivo da lista (Etapa 347), que o servidor lê do lançamento da devolução. */}
                <th>Motivo da lista</th>
                <th>Condição</th><th>Destino</th><th>Saída de origem</th><th>Responsável</th>
                <th aria-label="Ações"></th>
              </tr>
            </thead>
            <tbody>
              {devolucoes.map((d) => {
                const info = destinoInfo(d.destino);
                const motivo = MOTIVOS.find((m) => m.value === d.motivo);
                return (
                  <tr key={d.id}>
                    <td>{formatData(d.created_at)}</td>
                    <td>{d.material_codigo} — {d.material_nome}</td>
                    <td>{numeroPtBr(d.quantidade)}</td>
                    <td>{motivo ? motivo.label : d.motivo}</td>
                    <td>{d.motivo_da_lista || '—'}</td>
                    <td>{d.condicao || '—'}</td>
                    <td><span className={`almox-badge almox-badge-${info.cls}`}>{info.label}</span></td>
                    <td>{d.movimentacao_saida_id ? `#${d.movimentacao_saida_id}` : 'avulsa'}</td>
                    <td>{d.responsavel_nome || '—'}</td>
                    <td>
                      {/* Etapa 34 — a primeira coluna de ações desta tela. A devolução é
                          IMUTÁVEL (não há PUT nem DELETE, e a tabela não tem `status`), então
                          não existe `somenteLeitura`: anexar em devolução antiga é legítimo, e é
                          onde o comprovante costuma chegar. Sem gate de permissão, pelo mesmo
                          motivo da tela de Materiais — quem só tem `visualizar` precisa poder
                          baixar (B68). */}
                      <button className="almox-btn-icon" title="Anexos e documentos desta devolução"
                        data-testid={`anexos-devolucao-${d.id}`}
                        onClick={() => setAnexosDevolucao(d)}>
                        <FiPaperclip />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Anexos da devolução (Etapa 34) — a spec 12 pedia "fotos da devolução". Modal, e não
          bloco inline, porque esta tela não tem detalhe nenhum: é lista read-only mais o modal
          de criação, e a linha da lista é o único lugar com o `id`. */}
      {anexosDevolucao && (
        <AnexosModal
          titulo="Anexos da devolução"
          subtitulo={`${anexosDevolucao.material_codigo} — ${anexosDevolucao.material_nome} · ${formatData(anexosDevolucao.created_at)}`}
          entidade="devolucao"
          entidadeId={anexosDevolucao.id}
          onClose={() => setAnexosDevolucao(null)}
        />
      )}

      {showModal && (
        <div className="almox-modal-overlay" onClick={() => { if (!saving) setShowModal(false); }}>
          <div className="almox-modal" onClick={(e) => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>Nova devolução</h2>
              <button className="almox-modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="almox-modal-body">
                <div className="almox-form-grid">
                  <div className="almox-field">
                    <label className="almox-label" htmlFor="dev-material">Material<span className="required">*</span></label>
                    <select id="dev-material" className="almox-form-select" value={form.material_id}
                      onChange={(e) => {
                        setForm((f) => ({ ...f, material_id: e.target.value, movimentacao_saida_id: '', lote_id: '', series: [] }));
                        setBuscaTexto('');
                        setBuscaAplicada('');
                      }}>
                      <option value="">Selecionar material...</option>
                      {materiais.map((m) => <option key={m.id} value={m.id}>{m.codigo} — {m.nome}</option>)}
                    </select>
                  </div>

                  <div className="almox-field almox-form-full">
                    <label className="almox-label" htmlFor="dev-saida">Entrega de origem</label>
                    {form.material_id && (
                      // Etapa 253 (C477, RN-253.06): a busca da entrega. Enter no campo busca — não envia a devolução.
                      <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
                        <input id="dev-busca-entrega" className="almox-input" type="text" maxLength={60}
                          style={{ flex: '1 1 14rem', minWidth: 0 }}
                          aria-label="Buscar entrega"
                          placeholder="Buscar entrega: requisição, OS ou data (DD/MM/AAAA)"
                          value={buscaTexto}
                          onChange={(e) => setBuscaTexto(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); aplicarBusca(buscaTexto); } }} />
                        <button type="button" className="btn-almox-secondary" data-testid="dev-buscar-entrega"
                          onClick={() => aplicarBusca(buscaTexto)}>Buscar</button>
                        {buscaAplicada && (
                          <button type="button" className="btn-almox-secondary" data-testid="dev-limpar-busca"
                            onClick={() => aplicarBusca('')}>Limpar</button>
                        )}
                      </div>
                    )}
                    <select id="dev-saida" className="almox-form-select" value={form.movimentacao_saida_id}
                      onChange={(e) => setForm((f) => ({ ...f, movimentacao_saida_id: e.target.value, series: [] }))}>
                      <option value="">Devolução avulsa (sem entrega registrada)</option>
                      {saidas.map((s) => (
                        <option key={s.id} value={s.id} disabled={s.saldo_devolvivel <= 0}>{rotuloSaida(s)}</option>
                      ))}
                    </select>
                    {paginacao.temMais && (
                      <button type="button" className="btn-almox-secondary" data-testid="dev-saidas-mais-antigas"
                        style={{ alignSelf: 'flex-start', marginTop: '0.35rem' }}
                        disabled={paginacao.carregando} onClick={carregarMaisAntigas}>
                        {paginacao.carregando ? 'Carregando…' : 'Carregar entregas mais antigas'}
                      </button>
                    )}
                    {paginacao.semResultado && (
                      <small data-testid="dev-busca-vazia" style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                        Nenhuma entrega deste material para {buscaAplicada}.
                      </small>
                    )}
                    {paginacao.fim && (
                      <small data-testid="dev-saidas-fim" style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                        Não há entregas mais antigas deste material.
                      </small>
                    )}
                    <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                      Avulsa serve para sobra antiga ou material entregue antes do sistema — sem entrega, não há
                      limite de quantidade nem lote a herdar.
                    </small>
                  </div>

                  <div className="almox-field">
                    <label className="almox-label" htmlFor="dev-quantidade">Quantidade<span className="required">*</span></label>
                    <input id="dev-quantidade" className="almox-input" type="number" min="0" step="1"
                      max={maxDevolvivel !== null ? String(maxDevolvivel) : undefined}
                      value={form.quantidade}
                      onChange={(e) => setForm((f) => ({ ...f, quantidade: e.target.value }))} />
                    {maxDevolvivel !== null && (
                      <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                        Devolvível nesta entrega: {numeroPtBr(maxDevolvivel)} {materialSelecionado?.unidade || ''}
                      </small>
                    )}
                  </div>

                  <div className="almox-field">
                    <label className="almox-label" htmlFor="dev-motivo">Motivo<span className="required">*</span></label>
                    <select id="dev-motivo" className="almox-form-select" value={form.motivo}
                      onChange={(e) => setForm((f) => ({ ...f, motivo: e.target.value }))}>
                      <option value="">Selecionar...</option>
                      {MOTIVOS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                    </select>
                  </div>

                  {motivosDaLista.length > 0 && (
                    <div className="almox-field">
                      <label className="almox-label" htmlFor="dev-motivo-lista">
                        {devolucaoObrigatoria ? <>Motivo da lista<span className="required">*</span></> : 'Motivo da lista (opcional)'}
                      </label>
                      <select id="dev-motivo-lista" className="almox-form-select" value={form.motivo_id}
                        onChange={(e) => setForm((f) => ({ ...f, motivo_id: e.target.value }))}>
                        <option value="">{devolucaoObrigatoria ? 'Selecionar motivo...' : 'Nenhum'}</option>
                        {motivosDaLista.map((m) => <option key={m.id} value={String(m.id)}>{m.nome}</option>)}
                      </select>
                      <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                        Detalha o motivo acima com um dos motivos cadastrados; as Observações entram como complemento.
                      </small>
                    </div>
                  )}
                  {devolucaoSemMotivoAtivo && (
                    <div className="almox-hint" data-testid="dev-motivo-obrigatorio" style={{ color: '#e67e22', marginBottom: 10 }}>
                      {mensagemMotivoObrigatorio.semMotivo(MARCACAO_DEVOLUCAO)}
                    </div>
                  )}

                  <div className="almox-field">
                    <label className="almox-label" htmlFor="dev-condicao">Condição</label>
                    <select id="dev-condicao" className="almox-form-select" value={form.condicao}
                      onChange={(e) => escolherCondicao(e.target.value)}>
                      <option value="">Não avaliada</option>
                      {CONDICOES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                    <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                      A condição sugere o destino — você pode trocar.
                    </small>
                  </div>

                  <div className="almox-field">
                    <label className="almox-label" htmlFor="dev-destino">Destino<span className="required">*</span></label>
                    <select id="dev-destino" className="almox-form-select" value={form.destino}
                      onChange={(e) => setForm((f) => ({ ...f, destino: e.target.value }))}>
                      {DESTINOS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                    </select>
                    <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                      {destinoInfo(form.destino).ajuda}
                    </small>
                  </div>

                  {loteHerdado && (
                    <div className="almox-field">
                      <label className="almox-label">Lote (herdado da entrega)</label>
                      <div className="almox-badge almox-badge-ok">{loteHerdado.lote || `#${loteHerdado.lote_id}`}</div>
                    </div>
                  )}
                  {precisaSeletorDeLote && (
                    <div className="almox-field">
                      <label className="almox-label" htmlFor="dev-lote">Lote<span className="required">*</span></label>
                      <select id="dev-lote" className="almox-form-select" value={form.lote_id}
                        onChange={(e) => setForm((f) => ({ ...f, lote_id: e.target.value }))}>
                        <option value="">Selecionar lote...</option>
                        {lotes.map((l) => <option key={l.id} value={l.id}>{l.codigo} — saldo {numeroPtBr(l.saldo)}</option>)}
                      </select>
                    </div>
                  )}

                  {aceitaSerie && saidaSelecionada && (
                    <div className="almox-field almox-form-full">
                      <label className="almox-label">Séries devolvidas<span className="required">*</span></label>
                      <div style={{ maxHeight: 140, overflowY: 'auto', border: '1px solid var(--gmp-border)', borderRadius: 6, padding: 6 }}>
                        {saidaSelecionada.series.map((s) => (
                          <label key={s.id} style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: '0.85rem' }}>
                            <input type="checkbox" value={s.numero} checked={form.series.includes(s.numero)}
                              onChange={(e) => setForm((f) => ({
                                ...f,
                                series: e.target.checked ? [...f.series, s.numero] : f.series.filter((n) => n !== s.numero),
                              }))} />
                            {s.numero}
                          </label>
                        ))}
                        {saidaSelecionada.series.length === 0 && <small>Nenhuma série em aberto nesta entrega.</small>}
                      </div>
                      <small>{form.series.length}/{form.quantidade || 0} série(s) selecionada(s)</small>
                    </div>
                  )}
                  {aceitaSerie && !saidaSelecionada && (
                    <div className="almox-field almox-form-full">
                      <label className="almox-label" htmlFor="dev-series-texto">Números de série (um por linha)<span className="required">*</span></label>
                      <textarea data-sem-maiusculas id="dev-series-texto" className="almox-textarea" rows={3} value={form.seriesTexto}
                        onChange={(e) => setForm((f) => ({ ...f, seriesTexto: e.target.value }))} />
                    </div>
                  )}
                  {materialSelecionado?.controle_serie === 1 && !DESTINOS_COM_SERIE.includes(form.destino) && (
                    <div className="almox-field almox-form-full">
                      <small style={{ color: 'var(--gmp-warning)', fontSize: '0.78rem' }}>
                        Peça com número de série não pode ir direto para {destinoInfo(form.destino).label} por aqui.
                        Devolva ao Estoque e registre a baixa na tela Movimentações, que tem seletor de série.
                      </small>
                    </div>
                  )}

                  <div className="almox-field almox-form-full">
                    <label className="almox-label" htmlFor="dev-observacoes">Observações</label>
                    <textarea id="dev-observacoes" className="almox-textarea" rows={2} value={form.observacoes}
                      onChange={(e) => setForm((f) => ({ ...f, observacoes: e.target.value }))} />
                  </div>
                </div>
              </div>
              <div className="almox-modal-footer">
                <button type="button" className="btn-almox-secondary" onClick={() => setShowModal(false)} disabled={saving}>Cancelar</button>
                <button type="submit" className="btn-almox-primary" disabled={saving || devolucaoSemMotivoAtivo}>
                  {saving ? 'Registrando...' : 'Registrar devolução'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DevolucoesAlmoxarifado;
