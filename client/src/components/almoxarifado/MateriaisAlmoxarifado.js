import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { useAlmoxPermissoes } from '../../hooks/useAlmoxPermissoes';
import { useCategoriasMaterial } from '../../hooks/useCategoriasMaterial';
import { toast } from 'react-toastify';
import {
  FiEye,
  FiArrowUp, FiArrowDown, FiRefreshCw, FiMap, FiClipboard, FiFileText, FiTag,
  FiCheckSquare, FiPaperclip, FiInfo
} from 'react-icons/fi';
import AlmoxPageHeader from './AlmoxPageHeader';
import AnexosModal from './AnexosModal';
import ExtratoMaterialModal from './ExtratoMaterialModal';
import EtiquetasPdfModal from './EtiquetasPdfModal';
import PlanoInspecaoModal from './PlanoInspecaoModal';
import { FiltrosMateriais, TabelaMateriais, estaInativo, filtrarPorStatus, statusParaOServidor } from './TabelaMateriais';
import { AVISO_CADASTRO_NO_COMPRAS, ROTAS_ALMOXARIFADO_CONSULTA } from './rotasCadastroMaterial';
import { montarEtiquetaMaterial } from '../../utils/etiquetasPdf';
import { numeroPtBr } from './quantidadeDoMovimento'; // Etapa 298 (RN-298.04, B1702): a fracao com virgula
import { useTiposObrigatorios, mensagemMotivoObrigatorio } from './motivoObrigatorio'; // Etapa 343: a escolha da lista obrigatoria
import './Almoxarifado.css';

// Etapa 26: a lista de categorias saiu daqui (era a TERCEIRA cópia hardcoded — a que a varredura
// do design tinha deixado de fora) e passou a vir de GET /almoxarifado/categorias. Filtrar por
// 'EPI' aqui devolvia zero linhas, porque nenhum material da GMP tem essa categoria — e zero
// linhas parece estoque vazio, não filtro inútil.

// Etapa 341: o motivo do modal rapido zerado (ver `movMot`).
const MOTIVO_VAZIO = { escolha: '', texto: '', compl: '' };

const MateriaisAlmoxarifado = () => {
  const { bloquearSeNaoPode } = useAlmoxPermissoes();
  const { categorias } = useCategoriasMaterial();
  const [materiais, setMateriais] = useState([]);
  const [familias, setFamilias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoria, setCategoria] = useState('');
  const [familiaFilter, setFamiliaFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showMovModal, setShowMovModal] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [movTipo, setMovTipo] = useState('ENTRADA');
  const [movQtd, setMovQtd] = useState('');
  const [movRef, setMovRef] = useState('');
  // Etapa 341 (RN-341.05 a .07): o motivo, no molde da Nova Movimentação (Etapa 66, RN-09), num estado só — a lista que chega mexe nos
  // três juntos. `escolha`: '' (nada), 'OUTRO' (texto livre em `texto`) ou o id do cadastro como string; `compl` é o complemento opcional
  // do motivo do cadastro. Sem lista para o tipo, só `texto` aparece (o campo de antes).
  const [movMot, setMovMot] = useState(MOTIVO_VAZIO);
  const [movMotivos, setMovMotivos] = useState([]);
  const [movMotivosErro, setMovMotivosErro] = useState(false);
  // Etapa 343 (B1725): "a lista chegou" — so entao a lista vazia de um tipo obrigatorio vira o aviso de sem motivo ativo.
  const [movMotivosCarregados, setMovMotivosCarregados] = useState(false);
  const [savingMov, setSavingMov] = useState(false);
  const [extratoMaterialId, setExtratoMaterialId] = useState(null);
  const [etiquetas, setEtiquetas] = useState(null);
  // Etapa 30: guarda o OBJETO do material, não o id — o cabeçalho do modal mostra código, nome e
  // unidade, e a linha da lista já tem os três (os outros modais desta tela recebem id escalar
  // porque só precisam do id).
  const [planoMaterial, setPlanoMaterial] = useState(null);
  // Etapa 34: como o `planoMaterial`, guarda o OBJETO — o subtítulo do modal mostra código e nome,
  // e a linha da lista já tem os dois.
  const [anexosMaterial, setAnexosMaterial] = useState(null);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const materialIdAplicado = useRef(false);
  // Etapa 161 (RN-161.11, C400): o QR (`?material_id=`) mostra SO aquele material. Antes punha so o codigo na busca — que e parcial:
  // `MAT-001` listava tambem `MAT-0010`. O codigo continua na busca (estreita o pedido ao servidor); o filtro por id corta o resto e
  // soma com os outros filtros. Mexer na busca (ou Limpar filtros) solta.
  const [qrMaterialId, setQrMaterialId] = useState(null);

  useEffect(() => {
    const s = searchParams.get('status');
    const f = searchParams.get('familia_id');
    if (s) setStatusFilter(s);
    if (f) setFamiliaFilter(f);
    loadFamilias();
  }, []);

  useEffect(() => {
    if (materialIdAplicado.current) return;
    const material_id = searchParams.get('material_id');
    if (material_id && materiais.length > 0) {
      const material = materiais.find(m => m.id === parseInt(material_id));
      if (material) {
        setSearch(material.codigo);
        setQrMaterialId(material.id);
        materialIdAplicado.current = true;
      }
    }
  }, [materiais, searchParams]);

  const loadFamilias = async () => {
    try {
      const res = await api.get('/almoxarifado/familias');
      setFamilias(res.data || []);
    } catch { /* ignore */ }
  };

  // Etapa 38 (RN-38.05, G11 da 37): a chegada de `familias` reagenda a busca, porque
  // `loadMateriais` deriva `subfamilia_id` dela — com `?familia_id=<sub>` na URL antes da lista
  // chegar, o closure agendado tinha `familias = []` e mandava só `familia_id=<sub>` (zero
  // linhas). Revisão da 38: só importa quando há filtro de família — sem filtro, a chave fica
  // constante e a lista chegando depois dos 300 ms NÃO dispara um segundo GET.
  const familiasKey = familiaFilter ? familias.length : 0;
  useEffect(() => {
    const t = setTimeout(loadMateriais, 300);
    return () => clearTimeout(t);
  }, [search, categoria, familiaFilter, statusFilter, familiasKey]);

  // Etapa 160 (RN-160.06, C395): a pausa de 300 ms nao impede dois pedidos em voo — so a resposta do ultimo mexe na lista (o
  // contador fica aqui dentro: o inativar tambem chama; Fase 2 M7)
  const pedidoMateriaisRef = useRef(0);
  const loadMateriais = async () => {
    const meu = ++pedidoMateriaisRef.current;
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (categoria) params.categoria = categoria;
      // Etapa 37 (RN-37.06): o material grava `familia_id` = raiz e `subfamilia_id` = filha, então
      // mandar `familia_id=<sub>` devolvia zero linhas (parecia estoque vazio). Derivado de
      // `familias` na hora da busca, sem state novo — o reset de "Limpar filtros" continua valendo.
      if (familiaFilter) {
        const fam = familias.find(f => String(f.id) === String(familiaFilter));
        if (fam && fam.parent_id !== null && fam.parent_id !== undefined) {
          params.familia_id = fam.parent_id;
          params.subfamilia_id = fam.id;
        } else {
          params.familia_id = familiaFilter;
        }
      }
      // Etapa 355 (RN-355.05): só "Inativos" vai ao servidor; OK/Baixo/Crítico/Zerado filtram na tela pelo selo (`filtrarPorStatus`)
      if (statusParaOServidor(statusFilter)) params.status = statusParaOServidor(statusFilter);
      // Etapa 223 (RN-223.08, B1481): o numero em lote impedido de cada linha vem so com este pedido (opt-in do servidor). Aqui, e nao
      // no `paramsDaBusca` compartilhado: a lista do Compras nao pede (RN-223.09).
      params.com_lote_impedido = 1;
      const res = await api.get('/almoxarifado/materiais', { params });
      if (meu !== pedidoMateriaisRef.current) return;
      setMateriais(res.data);
    } catch {
      if (meu !== pedidoMateriaisRef.current) return;
      toast.error('Erro ao carregar materiais');
    } finally {
      if (meu === pedidoMateriaisRef.current) setLoading(false);
    }
  };

  // Etapa 193 (RN-193.01): Inativar e Reativar sairam daqui (o cadastro e so do Compras, que inativa e reativa com as mesmas
  // regras — Etapa 113). O filtro "Inativos" continua: o almoxarifado consulta o que foi inativado.

  const openMovModal = (material, tipo) => {
    setSelectedMaterial(material);
    setMovTipo(tipo);
    setMovQtd('');
    setMovMot(MOTIVO_VAZIO);
    setMovRef('');
    setShowMovModal(true);
  };

  // Etapa 341 (RN-341.05/.06/.07): os motivos ATIVOS do cadastro que servem ao tipo (`?tipo=`). Lista vazia — nenhum cadastrado, ou a
  // busca falhou — deixa só o campo de texto de antes: a busca nunca trava a movimentação (quem julga é o servidor).
  useEffect(() => {
    setMovMotivos([]);
    setMovMotivosErro(false);
    setMovMotivosCarregados(false);
    if (!showMovModal || !movTipo) return undefined;
    let cancelado = false;
    api.get(`/almoxarifado/motivos-movimentacao?tipo=${encodeURIComponent(movTipo)}`)
      .then((res) => {
        if (cancelado) return;
        const lista = Array.isArray(res?.data) ? res.data : [];
        setMovMotivos(lista);
        setMovMotivosCarregados(true);
        // A escolha do cadastro que não veio na lista do tipo novo é limpa (o select não pode mostrar uma coisa e o payload mandar
        // outra); o texto digitado antes de a lista chegar vira "Outro" em vez de sumir atrás do select.
        setMovMot((m) => {
          if (m.escolha && m.escolha !== 'OUTRO' && !lista.some((x) => String(x.id) === m.escolha)) return { ...m, escolha: '', compl: '' };
          if (lista.length > 0 && !m.escolha && m.texto) return { ...m, escolha: 'OUTRO' };
          return m;
        });
      })
      .catch(() => {
        if (cancelado) return;
        setMovMotivos([]);
        // A escolha do cadastro do tipo anterior ficaria no estado sem select para mostra-la; o aviso diz por que o select sumiu.
        setMovMotivosErro(true);
        setMovMot((m) => (m.escolha && m.escolha !== 'OUTRO' ? { ...m, escolha: '', compl: '' } : m));
      });
    return () => { cancelado = true; };
  }, [movTipo, showMovModal]);

  const movMotivoDoCadastro = () => (
    movMot.escolha && movMot.escolha !== 'OUTRO'
      ? movMotivos.find((m) => String(m.id) === movMot.escolha) || null
      : null
  );

  // Etapa 343 (RN-343.01 a .03), como na Nova Movimentacao: no tipo marcado em "Escolha da lista obrigatoria" o select nao oferece "Outro
  // (digitar)", o texto digitado antes de a lista (ou a configuracao) chegar e apagado (B1726), e o tipo marcado cuja lista CHEGOU vazia
  // trava o Registrar com o aviso; a busca que falha nao trava (B1725).
  const tiposObrigatorios = useTiposObrigatorios(showMovModal);
  const movObrigatorio = !!movTipo && tiposObrigatorios.includes(movTipo);
  const movObrigatorioSemMotivo = movObrigatorio && movMotivosCarregados && movMotivos.length === 0;
  useEffect(() => {
    if (!movObrigatorio || movMotivos.length === 0) return;
    setMovMot((m) => (m.escolha === 'OUTRO' || (!m.escolha && m.texto) ? { ...m, escolha: '', texto: '' } : m));
  }, [movObrigatorio, movMotivos]);

  const handleMovimentar = async (e) => {
    e.preventDefault();
    if (!movQtd || parseFloat(movQtd) <= 0) {
      toast.error('Informe uma quantidade válida');
      return;
    }
    // Etapa 343 (RN-343.03/.04, B1726): o tipo obrigatorio sem motivo da lista para aqui, com a literal que o servidor daria.
    if (movObrigatorioSemMotivo) {
      toast.error(mensagemMotivoObrigatorio.semMotivo(movTipo));
      return;
    }
    if (movObrigatorio && movMotivos.length > 0 && !movMotivoDoCadastro()) {
      toast.error(mensagemMotivoObrigatorio.exige(movTipo));
      return;
    }
    setSavingMov(true);
    try {
      // Etapa 341 (RN-341.05): motivo do cadastro -> `motivo_id` numerico e SEM `motivo` (o servidor recusa os dois juntos), o
      // complemento em `justificativa`; senao o corpo de antes, com o texto.
      const doCadastro = movMotivoDoCadastro();
      const compl = movMot.compl.trim();
      await api.post('/almoxarifado/movimentacoes', {
        material_id: selectedMaterial.id,
        tipo: movTipo,
        quantidade: parseFloat(movQtd),
        ...(doCadastro
          ? { motivo_id: Number(doCadastro.id), ...(compl ? { justificativa: compl } : {}) }
          : { motivo: movMot.texto }),
        referencia: movRef
      });
      toast.success(`${movTipo === 'ENTRADA' ? 'Entrada' : 'Saída'} registrada!`);
      setShowMovModal(false);
      loadMateriais();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao registrar movimentação');
    } finally {
      setSavingMov(false);
    }
  };

  // Etapa 355 (RN-355.04): o filtro Status pela régua do selo
  const materiaisVisiveis = filtrarPorStatus(qrMaterialId === null ? materiais : materiais.filter((m) => m.id === qrMaterialId), statusFilter);

  return (
    <div className="almox-page">
      <AlmoxPageHeader
        title="Materiais do Almoxarifado"
        subtitle={`${materiaisVisiveis.length} ${materiaisVisiveis.length === 1 ? 'material' : 'materiais'}`}
        breadcrumbs={[{ label: 'Materiais' }]}
        actions={
          <>
            <button className="btn-almox-secondary" onClick={loadMateriais}>
              <FiRefreshCw size={13} /> Atualizar
            </button>
          </>
        }
      />

      {/* Etapa 193 (RN-193.01): a lista e so consulta — quem cadastra, edita, inativa ou troca a foto e o Compras. */}
      <div className="almox-empty" data-testid="aviso-cadastro-no-compras" role="note"
        style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', marginBottom: 12, textAlign: 'left' }}>
        <FiInfo size={16} /> {AVISO_CADASTRO_NO_COMPRAS}
      </div>

      {/* 04/11/2026: filtros e tabela moram em `TabelaMateriais` — a mesma lista do Compras → Materiais (era para ser a mesma tela,
          mudada de lugar, e não outra). Os botões desta tela vão em `renderAcoes`. */}
      <FiltrosMateriais
        search={search} onSearch={(v) => { setSearch(v); setQrMaterialId(null); }}
        categoria={categoria} onCategoria={setCategoria} categorias={categorias}
        familiaFilter={familiaFilter} onFamilia={setFamiliaFilter} familias={familias}
        statusFilter={statusFilter} onStatus={setStatusFilter}
        onLimpar={() => { setSearch(''); setQrMaterialId(null); setCategoria(''); setFamiliaFilter(''); setStatusFilter(''); }}
      />

      <TabelaMateriais
        materiais={materiaisVisiveis}
        loading={loading}
        renderAcoes={(m) => (
          <>
            <button className="almox-btn-icon primary" title="Extrato"
              onClick={() => setExtratoMaterialId(m.id)}>
              <FiFileText />
            </button>
            {!estaInativo(m) && (
            <button className="almox-btn-icon primary" title="Requisitar"
              onClick={(e) => { if (!bloquearSeNaoPode('requisitar', e)) return; navigate(`/almoxarifado/requisicoes/nova?material_id=${m.id}`); }}>
              <FiClipboard />
            </button>
            )}
            {m.localizacao_padrao_id && (
              <button className="almox-btn-icon primary" title="Ver no mapa"
                onClick={() => navigate(`/almoxarifado/mapa?loc=${m.localizacao_padrao_id}`)}>
                <FiMap />
              </button>
            )}
            <button className="almox-btn-icon primary"
              title={m.controle_serie === 1 || m.controle_lote === 1 ? 'Etiquetas de lote/série deste material (abre Lotes e Séries)' : 'Imprimir etiqueta do material'}
              onClick={(e) => {
                if (!bloquearSeNaoPode('visualizar', e)) return;
                if (m.controle_serie === 1 || m.controle_lote === 1) {
                  navigate(`/almoxarifado/lotes?material_id=${m.id}${m.controle_serie === 1 ? '&aba=SERIES' : ''}`);
                } else {
                  setEtiquetas([montarEtiquetaMaterial(m, window.location.origin)]);
                }
              }}>
              <FiTag />
            </button>
            <button className="almox-btn-icon primary" title="Plano de inspeção"
              onClick={(e) => { if (!bloquearSeNaoPode('gerenciar_plano_inspecao', e)) return; setPlanoMaterial(m); }}>
              <FiCheckSquare />
            </button>
            {!estaInativo(m) && (<>
            <button className="almox-btn-icon success" title="Entrada rápida de estoque neste material"
              onClick={(e) => { if (!bloquearSeNaoPode('movimentar', e)) return; openMovModal(m, 'ENTRADA'); }}>
              <FiArrowUp />
            </button>
            <button className="almox-btn-icon danger" title="Saída rápida de estoque neste material"
              onClick={(e) => { if (!bloquearSeNaoPode('movimentar', e)) return; openMovModal(m, 'SAIDA'); }}>
              <FiArrowDown />
            </button>
            </>)}
            {/* Etapa 34 — anexos do material (ficha técnica, certificado, desenho).
                SEM `bloquearSeNaoPode`, de propósito e ao contrário de todos os
                vizinhos: `anexar_documento` é de sete perfis e `editar_material` de
                três, e quem só tem `visualizar` precisa poder BAIXAR (decisão B68 da
                Etapa 32). Gatear aqui daria a COMPRAS, PRODUÇÃO, GESTOR e QUALIDADE a
                permissão sem nenhuma superfície para exercê-la — que é exatamente o
                defeito que a Fase 0 desta etapa mediu. Quem esconde enviar e remover é
                o próprio bloco. NÃO "corrija" isto acrescentando o gate. */}
            <button className="almox-btn-icon" title="Anexos e documentos deste material"
              data-testid={`anexos-material-${m.id}`}
              onClick={() => setAnexosMaterial(m)}>
              <FiPaperclip />
            </button>
            {/* Etapa 193 (RN-193.01): Ver no lugar de Editar/Inativar/Reativar — a ficha so para leitura, para todo perfil
                que abre esta tela (o cadastro em si e do Compras). */}
            <button className="almox-btn-icon primary" title="Ver o cadastro deste material (somente consulta)"
              data-testid={`ver-material-${m.id}`}
              onClick={() => navigate(ROTAS_ALMOXARIFADO_CONSULTA.tela.ver(m.id))}>
              <FiEye />
            </button>
          </>
        )}
      />

      {/* Modal movimentação rápida */}
      {showMovModal && selectedMaterial && (
        <div className="almox-modal-overlay" onClick={() => setShowMovModal(false)}>
          <div className="almox-modal almox-modal-sm" onClick={e => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>{movTipo === 'ENTRADA' ? '📥 Entrada' : '📤 Saída'} de Material</h2>
              <button className="almox-modal-close" onClick={() => setShowMovModal(false)}>✕</button>
            </div>
            <form onSubmit={handleMovimentar}>
              <div className="almox-modal-body">
                <div style={{ background: 'var(--gmp-bg)', borderRadius: 8, padding: '12px 16px', marginBottom: 16, border: '1px solid var(--gmp-border)' }}>
                  <div style={{ fontWeight: 700, color: 'var(--gmp-text)' }}>{selectedMaterial.nome}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)', marginTop: 4 }}>
                    Saldo atual: <strong>{numeroPtBr(selectedMaterial.quantidade_atual)} {selectedMaterial.unidade}</strong>
                  </div>
                </div>

                <div className="almox-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                  <div className="almox-field almox-form-full">
                    <label className="almox-label">Tipo<span className="required">*</span></label>
                    <select className="almox-form-select" value={movTipo} onChange={e => setMovTipo(e.target.value)}>
                      <option value="ENTRADA">Entrada</option>
                      <option value="SAIDA">Saída</option>
                      <option value="AJUSTE">Ajuste (define saldo)</option>
                      <option value="DEVOLUCAO">Devolução</option>
                    </select>
                  </div>
                  <div className="almox-field almox-form-full">
                    <label className="almox-label">Quantidade<span className="required">*</span></label>
                    <input className="almox-input" type="number" min="0" step="1"
                      value={movQtd} onChange={e => setMovQtd(e.target.value)} placeholder="0" required />
                  </div>
                  {/* Etapa 341 (RN-341.05/.06): com motivo cadastrado para o tipo, o campo vira select (cadastro + "Outro (digitar)");
                      sem cadastro — ou se a busca falhou — fica o texto de antes. Saída e ajuste exigem o motivo do cadastro OU o texto. */}
                  {(() => {
                    const exige = movTipo === 'SAIDA' || movTipo === 'AJUSTE' || movObrigatorio;
                    const rotulo = (
                      <label className="almox-label" htmlFor={movMotivos.length > 0 ? 'movr-motivo-cadastro' : 'movr-motivo'}>
                        Motivo
                        {exige && <span className="required">*</span>}
                      </label>
                    );
                    const campoTexto = (
                      <input id="movr-motivo" className="almox-input" value={movMot.texto}
                        onChange={e => { const texto = e.target.value; setMovMot(m => ({ ...m, texto })); }}
                        placeholder="Ex: Compra, Uso interno..."
                        required={exige} />
                    );
                    // Etapa 343 (RN-343.03): tipo obrigatorio sem motivo ativo — o aviso no lugar do campo de texto.
                    if (movObrigatorioSemMotivo) {
                      return (
                        <div className="almox-field">
                          {rotulo}
                          <div data-testid="movr-motivo-sem-lista" role="alert"
                            style={{ fontSize: '0.8rem', color: 'var(--gmp-danger, #b42318)', marginTop: 4 }}>
                            {mensagemMotivoObrigatorio.semMotivo(movTipo)}
                          </div>
                        </div>
                      );
                    }
                    if (movMotivos.length === 0) {
                      return (
                        <div className="almox-field">
                          {rotulo}{campoTexto}
                          {movMotivosErro && (
                            <div data-testid="movr-motivos-erro" style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)', marginTop: 4 }}>
                              Não foi possível carregar os motivos do cadastro — digite o motivo.
                            </div>
                          )}
                        </div>
                      );
                    }
                    return (
                      <>
                        <div className="almox-field">
                          {rotulo}
                          <select id="movr-motivo-cadastro" className="almox-form-select" value={movMot.escolha} required={exige}
                            onChange={e => {
                              // Trocar de escolha limpa o texto e o complemento: os dois juntos (id + texto) são recusados pelo servidor.
                              const escolha = e.target.value;
                              setMovMot({ escolha, texto: '', compl: '' });
                            }}>
                            <option value="">Selecionar motivo...</option>
                            {movMotivos.map(m => <option key={m.id} value={String(m.id)}>{m.nome}</option>)}
                            {!movObrigatorio && <option value="OUTRO">Outro (digitar)</option>}
                          </select>
                          {movMot.escolha === 'OUTRO' && <div style={{ marginTop: 6 }}>{campoTexto}</div>}
                        </div>
                        {movMotivoDoCadastro() && (
                          <div className="almox-field">
                            <label className="almox-label" htmlFor="movr-motivo-complemento">Complemento (opcional)</label>
                            <input id="movr-motivo-complemento" className="almox-input" value={movMot.compl}
                              onChange={e => { const compl = e.target.value; setMovMot(m => ({ ...m, compl })); }}
                              placeholder="Detalhe que acompanha o motivo" />
                          </div>
                        )}
                      </>
                    );
                  })()}
                  <div className="almox-field">
                    <label className="almox-label">Referência (OS/NF)</label>
                    <input className="almox-input" value={movRef} onChange={e => setMovRef(e.target.value)} placeholder="Ex: OS-0042 / NF 1234" />
                  </div>
                </div>
              </div>
              <div className="almox-modal-footer">
                <button type="button" className="btn-almox-secondary" onClick={() => setShowMovModal(false)}>Cancelar</button>
                <button type="submit" className="btn-almox-primary" disabled={savingMov || movObrigatorioSemMotivo}>
                  {savingMov ? 'Salvando...' : 'Registrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Extrato do material */}
      {extratoMaterialId && (
        <ExtratoMaterialModal materialId={extratoMaterialId} onClose={() => setExtratoMaterialId(null)} />
      )}

      {/* Etiquetas PDF */}
      <EtiquetasPdfModal etiquetas={etiquetas} onClose={() => setEtiquetas(null)} />

      {/* Plano de inspeção do material (Etapa 30) */}
      {planoMaterial && (
        <PlanoInspecaoModal material={planoMaterial} onClose={() => setPlanoMaterial(null)} />
      )}

      {/* Anexos do material (Etapa 34) — a spec 01 pedia "ficha técnica e documentos anexos na
          tela do material". Modal, e não bloco na página de edição, porque aquela página exige
          `editar_material` e deixaria quatro dos sete perfis com a permissão e sem superfície. */}
      {anexosMaterial && (
        <AnexosModal
          titulo="Anexos do material"
          subtitulo={`${anexosMaterial.codigo} — ${anexosMaterial.nome}`}
          entidade="material"
          entidadeId={anexosMaterial.id}
          somenteLeitura /* Etapa 310 (RN-AM.04): anexo do material e incluido e removido no Compras; aqui so consulta e baixa */
          onClose={() => setAnexosMaterial(null)}
        />
      )}
    </div>
  );
};

export default MateriaisAlmoxarifado;
