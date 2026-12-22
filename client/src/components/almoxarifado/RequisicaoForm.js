import React, { useState, useEffect, useCallback } from 'react';
import { casaBuscaSemAcento, normalizarBusca } from '../../utils/buscaNoNavegador';
import { useNavigate, useSearchParams, useParams } from 'react-router-dom';
import api from '../../services/api';
import { resolveMaterialPhotoUrl } from '../../utils/resolveMaterialPhotoUrl';
import { toast } from 'react-toastify';
import { useAuth } from '../../context/AuthContext';
import { useRequisicoesMaterialContext } from './RequisicoesMaterialContext';
import { TIPO_REQUISICAO_LABELS, MSG_OS_DA_LISTA, MSG_OS_LISTA_FALHOU } from './requisicaoLabels';
import { FiPlus, FiTrash2, FiArrowLeft, FiSend, FiSearch, FiPackage, FiAlertTriangle, FiSave } from 'react-icons/fi';
import { DisponibilidadeBadge } from '../../utils/disponibilidadeEstoque';
import { numeroPtBr } from './quantidadeDoMovimento';
import './Almoxarifado.css';

// Etapa 260 (RN-260.05): o rótulo de um projeto da lista — nome, cliente (a lista do almoxarifado traz) e "(inativo)"; o escolhido que
// não está na lista (o projeto da OS, fora dela) aparece como "Projeto #<id>".
export const rotuloDoProjeto = (projetos, id) => {
  const p = (projetos || []).find((x) => String(x.id) === String(id));
  if (!p) return `Projeto #${id}`;
  const inativo = p.status && String(p.status).toLowerCase() !== 'ativo';
  return `${p.nome}${p.cliente_nome ? ` — ${p.cliente_nome}` : ''}${inativo ? ' (inativo)' : ''}`;
};
export const opcoesProjeto = (projetos, escolhido) => {
  const ops = (projetos || []).map((p) => ({ valor: String(p.id), rotulo: rotuloDoProjeto(projetos, p.id) }));
  if (escolhido && !ops.some((o) => o.valor === String(escolhido))) ops.push({ valor: String(escolhido), rotulo: `Projeto #${escolhido}` });
  return ops;
};

const RequisicaoForm = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const ctx = useRequisicoesMaterialContext();
  const warehouseMode = !!ctx.warehouseMode;
  const setorFixo = searchParams.get('setor') || ctx.setor || '';
  const setorReadOnly = !warehouseMode && !!setorFixo;
  const listPath = `${ctx.basePath}/requisicoes-material`;
  const apiPrefix = warehouseMode ? '/almoxarifado/requisicoes' : '/requisicoes-material';
  // Etapa 377 (D (354) 4, RN-377.06, B1866): o mesmo formulario edita o rascunho (rota /almoxarifado/requisicoes/:id/editar). Carrega a
  // requisicao, recusa o que nao for mais rascunho e grava com PUT .../rascunho; "Salvar e enviar" grava e depois envia.
  const { id: editarIdBruto } = useParams();
  const editarId = warehouseMode && editarIdBruto ? editarIdBruto : null;
  const [rascunho, setRascunho] = useState(null); // { numero } do rascunho em edicao
  const [rascunhoErro, setRascunhoErro] = useState(null);
  const voltarPara = editarId ? `/almoxarifado/requisicoes?id=${editarId}` : null;

  const [setores, setSetores] = useState([]);
  const [materiais, setMateriais] = useState([]);
  const [busca, setBusca] = useState('');
  const [resultados, setResultados] = useState([]);
  const [showBusca, setShowBusca] = useState(false);
  const [centrosCusto, setCentrosCusto] = useState([]);

  const [form, setForm] = useState({
    departamento: setorFixo,
    os_referencia: '',
    urgencia: 'NORMAL',
    observacoes: '',
    justificativa_urgencia: '',
    tipo_requisicao: 'CONSUMO',
    centro_custo_id: '',
    local_entrega: '',
    justificativa: '',
    data_necessidade: '',
  });

  const [itens, setItens] = useState([]);
  const [saving, setSaving] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [materiaisLoading, setMateriaisLoading] = useState(true);
  const [materiaisError, setMateriaisError] = useState(null);
  // Etapa 172 (RN-172.02/07, emenda C2): seletor de OS cadastrada. Etapa 354 (RN-354.04, B1762; C426): e o UNICO campo da OS — o texto
  // livre saiu (o "42" digitado nao casava com a "OS-042"); `form.os_referencia` e so o numero da OS escolhida ('' = sem OS).
  const [osId, setOsId] = useState('');
  const [ordensServico, setOrdensServico] = useState([]);
  const [osListaFalhou, setOsListaFalhou] = useState(false);
  const osListaUrl = warehouseMode ? '/almoxarifado/aux/ordens-servico' : '/requisicoes-material/aux/ordens-servico';

  useEffect(() => {
    let vivo = true;
    setOsListaFalhou(false);
    // Etapa 354 (RN-354.06, B1763): falhar aqui deixa o envio recusado (sem OS da lista, nao envia) — o aviso manda recarregar.
    api.get(osListaUrl)
      .then((res) => { if (vivo) setOrdensServico(Array.isArray(res.data) ? res.data : []); })
      .catch(() => { if (vivo) setOsListaFalhou(true); });
    return () => { vivo = false; };
  }, [osListaUrl]);

  // Etapa 260 (RN-260.05): o campo Projeto (opcional). Escolher uma OS cadastrada com projeto preenche e TRAVA o projeto (o servidor
  // recusa outro, RN-260.06); OS sem projeto, ou "Digitar outro número", destrava e volta ao que estava escolhido antes (ou vazio).
  const [projetoId, setProjetoId] = useState('');
  const [projetoDaOs, setProjetoDaOs] = useState(false);
  // Fase 5 (M2): o projeto escolhido à mão antes de a OS travar o campo — volta quando a OS deixa de mandar.
  const [projetoAntesDaOs, setProjetoAntesDaOs] = useState('');
  const [projetos, setProjetos] = useState([]);
  const [projetosFalhou, setProjetosFalhou] = useState(false);
  const projetosUrl = warehouseMode ? '/almoxarifado/aux/projetos' : '/requisicoes-material/aux/projetos';
  useEffect(() => {
    let vivo = true;
    setProjetosFalhou(false);
    api.get(projetosUrl)
      .then((res) => { if (vivo) setProjetos(Array.isArray(res.data) ? res.data : []); })
      .catch(() => { if (vivo) setProjetosFalhou(true); });
    return () => { vivo = false; };
  }, [projetosUrl]);

  const escolherOs = (valor) => {
    setOsId(valor);
    const os = valor ? ordensServico.find((o) => String(o.id) === String(valor)) : null;
    setForm((f) => ({ ...f, os_referencia: os?.numero_os || '' }));
    if (os && os.projeto_id) {
      if (!projetoDaOs) setProjetoAntesDaOs(projetoId);
      setProjetoId(String(os.projeto_id));
      setProjetoDaOs(true);
    } else if (projetoDaOs) {
      setProjetoId(projetoAntesDaOs);
      setProjetoDaOs(false);
    }
  };

  useEffect(() => {
    if (!editarId) return undefined;
    let vivo = true;
    api.get(`/almoxarifado/requisicoes/${editarId}`).then((res) => {
      if (!vivo) return;
      const r = res.data || {};
      if (r.status !== 'RASCUNHO') {
        setRascunhoErro(`A requisição ${r.numero || `#${editarId}`} não é mais rascunho: não dá para editar.`);
        return;
      }
      setRascunho({ numero: r.numero });
      setForm((f) => ({
        ...f,
        departamento: r.departamento || r.setor || '',
        os_referencia: r.os_referencia || '',
        urgencia: r.urgencia || 'NORMAL',
        observacoes: r.observacoes || '',
        justificativa_urgencia: r.justificativa_urgencia || '',
        tipo_requisicao: r.tipo_requisicao || 'CONSUMO',
        centro_custo_id: r.centro_custo_id ? String(r.centro_custo_id) : '',
        local_entrega: r.local_entrega || '',
        justificativa: r.justificativa || '',
        data_necessidade: r.data_necessidade ? String(r.data_necessidade).slice(0, 10) : '',
      }));
      setOsId(r.os_id ? String(r.os_id) : '');
      setProjetoId(r.projeto_id ? String(r.projeto_id) : '');
      setItens((r.itens || []).map((i) => ({
        material_id: i.material_id, material_nome: i.material_nome, material_codigo: i.material_codigo, unidade: i.unidade,
        tipo_icone: '', quantidade: Number(i.quantidade_solicitada), observacoes: i.observacoes || '',
        saldo_atual: i.quantidade_atual ?? i.saldo_atual,
      })));
    }).catch((err) => { if (vivo) setRascunhoErro(err.response?.data?.error || 'Não foi possível carregar o rascunho'); });
    return () => { vivo = false; };
  }, [editarId]);

  const refreshDisponibilidade = useCallback(async (itensAtuais) => {
    if (warehouseMode || !itensAtuais.length) return itensAtuais;
    try {
      const res = await api.post('/requisicoes-material/disponibilidade', {
        itens: itensAtuais.map((i) => ({ material_id: i.material_id, quantidade: i.quantidade })),
      });
      const map = new Map((res.data || []).map((r) => [r.material_id, r]));
      return itensAtuais.map((i) => {
        const st = map.get(i.material_id);
        if (!st) return i;
        return {
          ...i,
          disponibilidade: st.disponibilidade,
          saldo_suficiente: st.saldo_suficiente,
          disponibilidade_label: st.disponibilidade_label,
        };
      });
    } catch {
      return itensAtuais;
    }
  }, [warehouseMode]);

  useEffect(() => {
    loadMateriais();
    if (warehouseMode) loadSetores();
  }, [setorFixo, warehouseMode, form.departamento]);

  useEffect(() => {
    loadCentrosCusto();
  }, []);

  useEffect(() => {
    if (setorFixo) {
      setForm((f) => ({ ...f, departamento: setorFixo }));
    }
  }, [setorFixo]);

  useEffect(() => {
    // Etapa 160 (RN-160.06, C395): o minimo de 2 letras e a busca medem o termo aparado; material sem nome nao quebra
    if (normalizarBusca(busca).length < 2) { setResultados([]); return; }
    const filtered = materiais.filter(m => casaBuscaSemAcento(busca, m.nome, m.codigo)).slice(0, 8);
    setResultados(filtered);
  }, [busca, materiais]);

  useEffect(() => {
    if (warehouseMode || itens.length === 0) return undefined;
    let cancelled = false;
    const snapshot = itens;
    refreshDisponibilidade(snapshot).then((updated) => {
      if (cancelled) return;
      const changed = updated.some((u, idx) => (
        u.disponibilidade !== snapshot[idx]?.disponibilidade
        || u.saldo_suficiente !== snapshot[idx]?.saldo_suficiente
      ));
      if (changed) setItens(updated);
    });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itens.map((i) => `${i.material_id}:${i.quantidade}`).join('|'), warehouseMode]);

  const loadSetores = async () => {
    try {
      const res = await api.get('/almoxarifado/setores-requisicao');
      setSetores(res.data);
    } catch { /* optional */ }
  };

  const loadCentrosCusto = async () => {
    try {
      const res = await api.get('/almoxarifado/centros-custo');
      setCentrosCusto(Array.isArray(res.data) ? res.data : []);
    } catch { /* opcional — campo continua funcional vazio */ }
  };

  const loadMateriais = async () => {
    const setor = setorFixo || form.departamento;
    if (!warehouseMode && !setor && !ctx.moduloOrigem) {
      setMateriais([]);
      setMateriaisLoading(false);
      return;
    }
    setMateriaisLoading(true);
    setMateriaisError(null);
    try {
      const url = warehouseMode
        ? '/almoxarifado/materiais'
        : '/requisicoes-material/materiais';
      const params = {};
      if (setor) params.setor = setor;
      else if (ctx.moduloOrigem) params.modulo = ctx.moduloOrigem;
      const res = await api.get(url, { params });
      setMateriais(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setMateriais([]);
      const msg = err.response?.data?.error || 'Erro ao carregar materiais disponíveis';
      setMateriaisError(msg);
      toast.error(msg);
    } finally {
      setMateriaisLoading(false);
    }
  };

  useEffect(() => {
    const preId = searchParams.get('material_id');
    if (!preId || materiais.length === 0) return;
    const mat = materiais.find(m => String(m.id) === preId);
    if (mat) {
      setItens(prev => {
        if (prev.find(i => i.material_id === mat.id)) return prev;
        return [...prev, buildItemFromMaterial(mat)];
      });
    }
  }, [materiais, searchParams]);

  const buildItemFromMaterial = (material) => {
    const base = {
      material_id: material.id,
      material_nome: material.nome,
      material_codigo: material.codigo,
      unidade: material.unidade,
      tipo_icone: material.tipo_icone || '',
      quantidade: 1,
      observacoes: '',
    };
    if (warehouseMode) {
      return { ...base, saldo_atual: material.quantidade_atual };
    }
    return {
      ...base,
      disponibilidade: material.disponibilidade,
      saldo_suficiente: material.saldo_suficiente,
      disponibilidade_label: material.disponibilidade_label,
    };
  };

  const adicionarItem = (material) => {
    if (itens.find(i => i.material_id === material.id)) {
      toast.info(`${material.nome} já está na lista`);
      setShowBusca(false);
      setBusca('');
      return;
    }
    setItens(prev => [...prev, buildItemFromMaterial(material)]);
    setBusca('');
    setResultados([]);
    setShowBusca(false);
  };

  const removerItem = (material_id) => {
    setItens(prev => prev.filter(i => i.material_id !== material_id));
  };

  const atualizarItem = (material_id, campo, valor) => {
    setItens(prev => prev.map(i => i.material_id === material_id ? { ...i, [campo]: valor } : i));
  };

  const validarFormulario = (salvarRascunho) => {
    // Setor continua exigido mesmo em rascunho: a whitelist de materiais por setor depende dele
    // e o server também exige na criação (não é regra client-only) — decisão consciente do fix loop.
    if (!form.departamento) { toast.error('Setor é obrigatório'); return false; }
    if (itens.length === 0) { toast.error('Adicione ao menos um material'); return false; }
    // RN-A (Etapa 33): toda saida de material precisa de OS. Pulada no rascunho, igual ao
    // servidor — quem cobra de verdade e o backend, na criacao e no envio do rascunho.
    // Etapa 354 (RN-354.05): a OS escolhida na lista (o texto livre saiu).
    if (!salvarRascunho && !osId) {
      toast.error(MSG_OS_DA_LISTA);
      return false;
    }
    // Justificativa de urgência é regra client-only (server não exige nem no envio direto) — pulada
    // ao salvar rascunho, já que rascunho existe justamente para permitir salvar incompleto.
    if (!salvarRascunho && form.urgencia !== 'NORMAL' && !form.justificativa_urgencia) {
      toast.error('Justifique a urgência para requisições urgentes/críticas');
      return false;
    }
    // EMERGENCIAL exige justificativa nos dois fluxos: o server valida isso independente de
    // salvar_rascunho (RequisicaoSchema.superRefine), então bloquear aqui evita round-trip com 400.
    if (form.tipo_requisicao === 'EMERGENCIAL' && !form.justificativa.trim()) {
      toast.error('Justifique a requisição emergencial');
      return false;
    }
    return true;
  };

  const enviarRequisicao = async (salvarRascunho) => {
    if (!validarFormulario(salvarRascunho)) return;
    const setSavingFlag = salvarRascunho ? setSavingDraft : setSaving;
    setSavingFlag(true);
    try {
      // Etapa 67 (T4b): data_necessidade so vai quando preenchida — vazio = sem prazo (contrato
      // do servidor, fd159b6). O <input type="date"> ja entrega AAAA-MM-DD.
      const { data_necessidade: dataNecessidade, ...formSemData } = form;
      const payload = {
        ...formSemData,
        ...(dataNecessidade ? { data_necessidade: dataNecessidade } : {}),
        os_referencia: String(form.os_referencia || '').trim(),
        os_id: osId ? Number(osId) : null,
        // Etapa 260 (RN-260.05): só quando escolhido
        ...(projetoId ? { projeto_id: Number(projetoId) } : {}),
        centro_custo_id: form.centro_custo_id || undefined,
        setor: form.departamento,
        modulo_origem: ctx.moduloOrigem,
        salvar_rascunho: salvarRascunho,
        itens: itens.map(i => ({
          material_id: i.material_id,
          quantidade: parseFloat(i.quantidade),
          observacoes: i.observacoes
        }))
      };
      if (editarId) {
        // Etapa 377 (RN-377.06): grava o rascunho; "Salvar e enviar" envia depois (se o envio falhar, o rascunho ja ficou salvo)
        const salvo = await api.put(`${apiPrefix}/${editarId}/rascunho`, payload);
        if (salvarRascunho) {
          toast.success(`Rascunho ${salvo.data.numero} salvo`);
        } else {
          try {
            const env = await api.post(`${apiPrefix}/${editarId}/enviar`, {});
            toast.success(`Requisição ${salvo.data.numero} enviada! ${env.data.aprovacao === 'automatica' ? '(Aprovação automática)' : 'Aguardando aprovação do almoxarifado.'}`);
          } catch (errEnvio) {
            toast.error(`Rascunho ${salvo.data.numero} salvo, mas não foi enviado: ${errEnvio.response?.data?.error || 'erro ao enviar'}`);
          }
        }
        navigate(voltarPara);
        return;
      }
      const res = await api.post(apiPrefix, payload);
      if (salvarRascunho) {
        toast.success(`Rascunho ${res.data.numero} salvo`);
      } else {
        toast.success(`Requisição ${res.data.numero} criada! ${res.data.aprovacao === 'automatica' ? '(Aprovação automática)' : 'Aguardando aprovação do almoxarifado.'}`);
      }
      navigate(listPath);
    } catch (err) {
      toast.error(err.response?.data?.error || (salvarRascunho ? 'Erro ao salvar rascunho' : 'Erro ao criar requisição'));
    } finally {
      setSavingFlag(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await enviarRequisicao(false);
  };

  const handleSalvarRascunho = async () => {
    await enviarRequisicao(true);
  };

  const totalItens = itens.length;
  const itensSemEstoque = warehouseMode
    ? itens.filter(i => i.saldo_atual < i.quantidade)
    : itens.filter(i => i.disponibilidade && i.disponibilidade !== 'em_estoque');

  if (editarId && rascunhoErro) {
    return (
      <div className="almox-page">
        <div className="almox-empty" role="alert">
          <p>{rascunhoErro}</p>
          <button type="button" className="btn-almox-secondary" onClick={() => navigate(voltarPara)}>Voltar à requisição</button>
        </div>
      </div>
    );
  }

  return (
    <div className="almox-page">
      <div className="almox-header">
        <div>
          <h1>{editarId ? `Editar rascunho${rascunho ? ` ${rascunho.numero}` : ''}` : 'Nova Requisição de Material'}</h1>
          <p>
            {warehouseMode
              ? 'Solicite materiais do almoxarifado'
              : `Solicitação do setor ${setorFixo || form.departamento || '—'}`}
          </p>
        </div>
        <button className="btn-almox-secondary" onClick={() => navigate(voltarPara || listPath)}>
          <FiArrowLeft size={14} /> Voltar
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 24, alignItems: 'start' }}>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

            <div style={{ background: 'var(--gmp-surface)', border: '1px solid var(--gmp-border)', borderRadius: 12, padding: 24 }}>
              <div className="almox-section-title">Dados da Requisição</div>
              <div className="almox-form-grid">
                <div className="almox-field">
                  <label className="almox-label">Setor Requisitante</label>
                  {setorReadOnly ? (
                    <input className="almox-input" value={form.departamento} readOnly
                      style={{ background: 'var(--gmp-bg)', cursor: 'not-allowed' }} />
                  ) : (
                    <select className="almox-form-select" value={form.departamento}
                      onChange={e => {
                        setForm(f => ({ ...f, departamento: e.target.value }));
                      }}>
                      <option value="">Selecionar...</option>
                      {(setores.length ? setores : [{ nome: form.departamento }]).map(s => (
                        <option key={s.id || s.nome} value={s.nome}>{s.nome}</option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="almox-field">
                  {/* Etapa 354 (RN-354.04/06, B1762/B1763): a OS só da lista — o campo "Número da OS" de digitar saiu. */}
                  <label className="almox-label" htmlFor="req-os-select">OS *</label>
                  <select id="req-os-select" data-testid="req-os-select" className="almox-form-select" value={osId}
                    onChange={e => escolherOs(e.target.value)}>
                    <option value="">Escolha a OS</option>
                    {ordensServico.map(os => (
                      <option key={os.id} value={String(os.id)}>
                        {os.numero_os}{os.status ? ` (${os.status})` : ''}
                      </option>
                    ))}
                  </select>
                  <small data-testid={osListaFalhou ? 'req-os-aviso' : undefined}
                    style={{ fontSize: '0.7rem', color: osListaFalhou ? '#b91c1c' : 'var(--gmp-text-light)' }}>
                    {osListaFalhou
                      ? MSG_OS_LISTA_FALHOU
                      : 'obrigatória — é o que permite saber depois em qual serviço o material foi usado'}
                  </small>
                </div>
                <div className="almox-field">
                  <label className="almox-label" htmlFor="req-projeto-select">Projeto</label>
                  <select id="req-projeto-select" data-testid="req-projeto-select" className="almox-form-select" value={projetoId}
                    disabled={projetoDaOs} onChange={e => setProjetoId(e.target.value)}>
                    <option value="">— sem projeto —</option>
                    {opcoesProjeto(projetos, projetoId).map((p) => (
                      <option key={p.valor} value={p.valor}>{p.rotulo}</option>
                    ))}
                  </select>
                  <small data-testid="req-projeto-dica" style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)' }}>
                    {projetoDaOs
                      ? 'vem da OS escolhida'
                      : projetosFalhou
                        ? 'Não foi possível carregar os projetos.'
                        : 'opcional'}
                  </small>
                </div>
                <div className="almox-field">
                  <label className="almox-label">Tipo de requisição</label>
                  <select className="almox-form-select" value={form.tipo_requisicao}
                    onChange={e => setForm(f => ({ ...f, tipo_requisicao: e.target.value }))}>
                    {Object.entries(TIPO_REQUISICAO_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <div className="almox-field">
                  <label className="almox-label">Centro de custo</label>
                  <select className="almox-form-select" value={form.centro_custo_id}
                    onChange={e => setForm(f => ({ ...f, centro_custo_id: e.target.value }))}>
                    <option value="">—</option>
                    {centrosCusto.map(cc => (
                      <option key={cc.id} value={cc.id}>{cc.codigo} — {cc.nome}</option>
                    ))}
                  </select>
                </div>
                <div className="almox-field">
                  <label className="almox-label">Local de entrega</label>
                  <input className="almox-input" value={form.local_entrega}
                    onChange={e => setForm(f => ({ ...f, local_entrega: e.target.value }))}
                    placeholder="Ex: Galpão 2 / Bancada 4" />
                </div>
                <div className="almox-field">
                  <label className="almox-label" htmlFor="req-data-necessidade">Data de necessidade</label>
                  <input id="req-data-necessidade" name="data_necessidade" type="date" className="almox-input"
                    value={form.data_necessidade}
                    onChange={e => setForm(f => ({ ...f, data_necessidade: e.target.value }))} />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Urgência<span className="required">*</span></label>
                  <select className="almox-form-select" value={form.urgencia} onChange={e => setForm(f => ({ ...f, urgencia: e.target.value }))}>
                    <option value="NORMAL">Normal — atendimento padrão</option>
                    <option value="URGENTE">⚠️ Urgente — linha parada</option>
                    <option value="CRITICO">🔴 Crítico — risco de segurança</option>
                  </select>
                </div>
                {form.urgencia !== 'NORMAL' && (
                  <div className="almox-field almox-form-full">
                    <label className="almox-label">Justificativa da urgência<span className="required">*</span></label>
                    <textarea className="almox-textarea" rows={2} value={form.justificativa_urgencia}
                      onChange={e => setForm(f => ({ ...f, justificativa_urgencia: e.target.value }))}
                      placeholder="Descreva o motivo da urgência..." />
                  </div>
                )}
                {form.tipo_requisicao === 'EMERGENCIAL' && (
                  <div className="almox-field almox-form-full">
                    <label className="almox-label">Justificativa<span className="required">*</span></label>
                    <textarea className="almox-textarea" rows={2} value={form.justificativa}
                      onChange={e => setForm(f => ({ ...f, justificativa: e.target.value }))}
                      placeholder="Descreva o motivo da requisição emergencial..." />
                    <div className="almox-hint-banner" style={{ marginTop: 6, fontSize: '0.75rem' }}>
                      Requisições emergenciais exigem justificativa para liberação imediata.
                    </div>
                  </div>
                )}
                <div className="almox-field almox-form-full">
                  <label className="almox-label">Observações gerais</label>
                  <textarea className="almox-textarea" rows={2} value={form.observacoes}
                    onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))}
                    placeholder="Informações adicionais para o almoxarife..." />
                </div>
              </div>
            </div>

            <div style={{ background: 'var(--gmp-surface)', border: '1px solid var(--gmp-border)', borderRadius: 12, padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div className="almox-section-title" style={{ margin: 0 }}>
                  Materiais Solicitados {totalItens > 0 && <span style={{ color: 'var(--gmp-text-light)' }}>({totalItens})</span>}
                </div>
                <button type="button" className="btn-almox-primary" style={{ padding: '6px 14px', fontSize: '0.8rem' }}
                  onClick={() => setShowBusca(true)}>
                  <FiPlus size={13} /> Adicionar Material
                </button>
              </div>

              {!warehouseMode && setorFixo && (
                <div className="almox-hint-banner" style={{ marginBottom: 12, fontSize: '0.8rem' }}>
                  Materiais do almoxarifado para o setor <strong>{setorFixo}</strong>
                  {materiaisLoading ? ' (carregando...)' : ''}.
                  A disponibilidade é exibida por status, sem quantidade exata em estoque.
                </div>
              )}

              {materiaisError && (
                <div className="almox-aviso-erro">
                  {materiaisError}
                </div>
              )}

              {!materiaisLoading && !materiaisError && materiais.length === 0 && (
                <div style={{ marginBottom: 12, padding: '10px 14px', fontSize: '0.8rem', color: 'var(--gmp-text-light)', background: 'var(--gmp-bg)', border: '1px solid var(--gmp-border)', borderRadius: 8 }}>
                  Nenhum material ativo cadastrado no almoxarifado. Solicite o cadastro ao almoxarife antes de abrir a requisição.
                </div>
              )}

              {showBusca && (
                <div style={{ marginBottom: 16, position: 'relative' }}>
                  <div className="almox-search-wrapper">
                    <FiSearch className="almox-search-icon" />
                    <input className="almox-search-input" autoFocus
                      placeholder="Buscar material por nome ou código..."
                      value={busca} onChange={e => setBusca(e.target.value)} />
                  </div>
                  {resultados.length > 0 && (
                    <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--gmp-surface)', border: '1px solid var(--gmp-border)', borderRadius: 8, boxShadow: 'var(--elevation-4)', zIndex: 100, marginTop: 4 }}>
                      {resultados.map(m => (
                        <div key={m.id} onClick={() => adicionarItem(m)}
                          style={{ padding: '10px 16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12, borderBottom: '1px solid var(--gmp-border)', transition: 'background 0.1s' }}
                          onMouseEnter={e => e.currentTarget.style.background = 'var(--gmp-bg)'}
                          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                          <div className="almox-foto-placeholder" style={{ width: 32, height: 32, fontSize: 14 }}>
                            {m.foto ? <img src={resolveMaterialPhotoUrl(m.foto)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 6 }} onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : <FiPackage />}
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{m.nome}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)', display: 'flex', alignItems: 'center', gap: 8 }}>
                              {m.codigo}
                              {warehouseMode ? (
                                <span>· Saldo: {numeroPtBr(m.quantidade_atual)} {m.unidade}</span>
                              ) : (
                                <DisponibilidadeBadge disponibilidade={m.disponibilidade} />
                              )}
                            </div>
                          </div>
                          <FiPlus size={14} style={{ color: '#4facfe' }} />
                        </div>
                      ))}
                    </div>
                  )}
                  {busca.length >= 2 && resultados.length === 0 && (
                    <div style={{ padding: '10px 16px', color: 'var(--gmp-text-light)', fontSize: '0.875rem', background: 'var(--gmp-bg)', border: '1px solid var(--gmp-border)', borderRadius: 8, marginTop: 4 }}>
                      {materiaisLoading
                        ? 'Carregando materiais...'
                        : materiais.length === 0
                          ? 'Nenhum material disponível para requisição neste setor.'
                          : `Nenhum material encontrado para "${busca}"`}
                    </div>
                  )}
                  <button type="button" onClick={() => { setShowBusca(false); setBusca(''); }}
                    style={{ marginTop: 8, fontSize: '0.8rem', color: 'var(--gmp-text-light)', background: 'none', border: 'none', cursor: 'pointer' }}>
                    Cancelar busca
                  </button>
                </div>
              )}

              {itens.length === 0 ? (
                <div className="almox-empty" style={{ padding: '32px 20px' }}>
                  <FiPackage size={36} style={{ opacity: 0.25, display: 'block', margin: '0 auto 10px' }} />
                  <p>Nenhum material adicionado ainda</p>
                </div>
              ) : (
                <>
                  {itensSemEstoque.length > 0 && (
                    <div style={{ background: 'rgba(229,152,0,0.08)', border: '1px solid rgba(229,152,0,0.25)', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: '0.8rem', color: 'var(--gmp-warning)', display: 'flex', gap: 8, alignItems: 'center' }}>
                      <FiAlertTriangle size={14} />
                      {warehouseMode ? (
                        <span>{itensSemEstoque.length} item(ns) com saldo insuficiente. A requisição será registrada mas pode não ser atendida integralmente.</span>
                      ) : (
                        <span>{itensSemEstoque.length} item(ns) com disponibilidade parcial ou sem estoque. O setor de Compras será notificado automaticamente ao enviar.</span>
                      )}
                    </div>
                  )}
                  {itens.map((item) => (
                    <div key={item.material_id} style={{ padding: '14px 0', borderBottom: '1px solid var(--gmp-border)', display: 'grid', gridTemplateColumns: 'auto 1fr auto auto', gap: 14, alignItems: 'start' }}>
                      <div style={{ width: 36, height: 36, borderRadius: 8, background: 'var(--gmp-bg)', border: '1px solid var(--gmp-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>
                        {item.tipo_icone || <FiPackage size={16} />}
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{item.material_nome}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          {item.material_codigo}
                          {warehouseMode ? (
                            <span style={{ color: item.saldo_atual < item.quantidade ? 'var(--gmp-warning)' : 'inherit' }}>
                              · Saldo: {numeroPtBr(item.saldo_atual)} {item.unidade}
                              {item.saldo_atual < item.quantidade && ' ⚠ Insuficiente'}
                            </span>
                          ) : (
                            <DisponibilidadeBadge disponibilidade={item.disponibilidade} />
                          )}
                        </div>
                        <input className="almox-input" style={{ marginTop: 6, fontSize: '0.8rem', padding: '4px 8px' }}
                          value={item.observacoes} onChange={e => atualizarItem(item.material_id, 'observacoes', e.target.value)}
                          placeholder="Obs. deste item (opcional)" />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                        <input className="almox-count-input" type="number" min="1" step="1"
                          value={item.quantidade}
                          onChange={e => atualizarItem(item.material_id, 'quantidade', e.target.value)} />
                        <div style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)' }}>{item.unidade}</div>
                      </div>
                      <button type="button" className="almox-btn-icon danger" onClick={() => removerItem(item.material_id)}>
                        <FiTrash2 size={14} />
                      </button>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>

          <div style={{ position: 'sticky', top: 80, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ background: 'var(--gmp-surface)', border: '1px solid var(--gmp-border)', borderRadius: 12, padding: 20 }}>
              <div className="almox-section-title" style={{ marginTop: 0 }}>Resumo</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  ['Solicitante', user?.nome || '—'],
                  ['Setor', form.departamento || '—'],
                  ['Tipo', TIPO_REQUISICAO_LABELS[form.tipo_requisicao] || form.tipo_requisicao],
                  ['Total de itens', totalItens],
                  ['Urgência', form.urgencia],
                  ['OS / Ref.', form.os_referencia || '—'],
                  ['Projeto', projetoId ? rotuloDoProjeto(projetos, projetoId) : '—'],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                    <span style={{ color: 'var(--gmp-text-light)' }}>{k}</span>
                    <span style={{ fontWeight: 600 }}>{v}</span>
                  </div>
                ))}
              </div>
            </div>

            {form.urgencia === 'CRITICO' && (
              <div className="almox-aviso-erro almox-aviso-erro-largo">
                🔴 Requisição crítica. O almoxarife será notificado imediatamente.
              </div>
            )}

            <button type="submit" className="btn-almox-primary" disabled={saving || savingDraft || itens.length === 0}
              style={{ justifyContent: 'center', padding: '12px' }}>
              <FiSend size={14} /> {saving ? 'Enviando...' : (editarId ? 'Salvar e enviar' : 'Enviar Requisição')}
            </button>
            {/* Rascunho depende das rotas /enviar e /cancelar, exclusivas do almoxarifado. */}
            {warehouseMode && (
              <button type="button" className="btn-almox-secondary" disabled={saving || savingDraft || itens.length === 0}
                style={{ justifyContent: 'center' }}
                onClick={handleSalvarRascunho}>
                <FiSave size={14} /> {savingDraft ? 'Salvando...' : 'Salvar Rascunho'}
              </button>
            )}
            <button type="button" className="btn-almox-secondary" style={{ justifyContent: 'center' }}
              onClick={() => navigate(voltarPara || listPath)}>
              Cancelar
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default RequisicaoForm;
