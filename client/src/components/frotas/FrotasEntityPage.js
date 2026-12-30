import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../../services/api';
import { fetchFrotasMeta } from '../../utils/frotasApi';
import { toast } from 'react-toastify';
import { FiPlus, FiSearch, FiEdit, FiTrash2, FiX, FiCheck } from 'react-icons/fi';
import FrotasPageHeader from './FrotasPageHeader';
import { ENTITY_CONFIGS, rotuloDoSelo } from './frotasEntityConfigs';
import { avisoDoPeriodoInvertido, dataPronta } from './periodo';
import { mascararTelefoneDigitando, mascararTelefoneCompleto } from '../../utils/telefone';
import { useAuth } from '../../context/AuthContext';
import { getEffectiveUser } from '../../services/permissionsCache';
import { perfilFrota, PERFIS_FROTA } from '../../utils/systemPermissions';
import './Frotas.css';

/**
 * Etapa 376 (RN-376.02/03): os filtros que o endereco pede (o alerta do painel abre /frota/viagens?veiculo_id=5&status=em_andamento). So as
 * chaves que a tela tem, e so valor que o campo mostra: um filtro invisivel deixaria a lista menor sem ninguem saber por que.
 */
export function filtrosDoEndereco(config, search) {
  const q = new URLSearchParams(search || '');
  const filtros = {};
  (config?.filters || []).forEach((f) => {
    const v = q.get(f.key);
    if (v && f.options.some((o) => String(o.value) === v)) filtros[f.key] = v;
  });
  if (config?.filtroVeiculoPeriodo) {
    if (/^[1-9]\d*$/.test(q.get('veiculo_id') || '')) filtros.veiculo_id = q.get('veiculo_id');
    ['data_inicio', 'data_fim'].forEach((k) => {
      if (/^\d{4}-\d{2}-\d{2}$/.test(q.get(k) || '')) filtros[k] = q.get(k);
    });
  }
  return filtros;
}

/**
 * Etapa 357 (RN-357.06): o 409 da leitura menor que a atual pergunta no formulario do gestor. Desde a Etapa 388 (RN-388.10, B1915) tambem o
 * da leitura muito maior que a ultima: o mesmo aviso e o mesmo "Confirmar mesmo assim" (reenvia com confirmar_km_menor: true). Os limites
 * sao do servidor; a tela so mostra a frase dele.
 */
const CODES_MUITO_MAIOR = ['KM_MUITO_MAIOR_QUE_ATUAL', 'HORIMETRO_MUITO_MAIOR_QUE_ATUAL'];
const CODES_DA_PERGUNTA = ['KM_MENOR_QUE_ATUAL', 'HORIMETRO_MENOR_QUE_ATUAL', ...CODES_MUITO_MAIOR];
export const DICA_MENOR = 'Se for um lançamento atrasado, confirme para gravar assim mesmo.';
export const DICA_MUITO_MAIOR = 'Se o número estiver certo, confirme para gravar assim mesmo.';

const FrotasEntityPage = ({ entityKey }) => {
  const config = ENTITY_CONFIGS[entityKey];
  const { search: endereco } = useLocation();
  const { user } = useAuth();
  // Frota Etapa 2 (RN-F2.14): CONSULTA so le — sem Novo, Editar, Aprovar e Excluir (ate aqui via os botoes e levava 403 ao salvar).
  // A regua e a do servidor (perfilFrota); quem decide continua sendo ele.
  const podeAlterar = perfilFrota(getEffectiveUser(user)) !== PERFIS_FROTA.CONSULTA;
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [veiculos, setVeiculos] = useState([]);
  const [motoristas, setMotoristas] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  // Frota Etapa 9 (RN-F9.18): os destinos ativos, para o select da Viagem (config.needsDestinos).
  const [destinos, setDestinos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(() => filtrosDoEndereco(config, endereco));
  // Etapa 376: o endereco mudou com a tela aberta (o menu volta para a lista inteira; outro alerta abre a viagem dele)
  const enderecoRef = useRef(endereco);
  useEffect(() => {
    if (enderecoRef.current === endereco) return;
    enderecoRef.current = endereco;
    setFilters(filtrosDoEndereco(config, endereco));
  }, [config, endereco]);
  // o ano pela metade nao filtra nem acusa periodo invertido
  const periodo = { data_inicio: dataPronta(filters.data_inicio), data_fim: dataPronta(filters.data_fim) };
  const periodoInvertido = avisoDoPeriodoInvertido(periodo);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  // Etapa 357 (B36/D10, RN-357.06): a pergunta do km/horimetro menor que o atual (o texto do servidor) — aviso no formulario, nao toast
  const [leituraMenor, setLeituraMenor] = useState(null);
  // mexer no formulario, abrir ou fechar a janela desfaz a pergunta (a confirmacao vale para o que foi perguntado)
  useEffect(() => { setLeituraMenor(null); }, [form, showModal]);
  // Frota Etapa 11 (C15, RN-F11.09): o que o formulario leu dos campos de config.leiturasLidas ao abrir a edicao (vai no PUT).
  const lidasRef = useRef(null);

  const loadAux = useCallback(async () => {
    const promises = [fetchFrotasMeta().catch(() => null)];
    if (config.needsVeiculos) promises.push(api.get('/frotas/veiculos').catch(() => ({ data: [] })));
    if (config.needsMotoristas) promises.push(api.get('/frotas/motoristas').catch(() => ({ data: [] })));
    // Frota Etapa 1 (T7, F2-5): usuarios ativos com o motorista a que cada um ja esta ligado.
    if (config.needsUsuariosVinculaveis) promises.push(api.get('/frotas/usuarios-vinculaveis').catch(() => ({ data: [] })));
    if (config.needsDestinos) promises.push(api.get('/frotas/destinos').catch(() => ({ data: [] })));
    const results = await Promise.all(promises);
    setMeta(results[0]);
    let idx = 1;
    if (config.needsVeiculos) { setVeiculos(results[idx]?.data || []); idx += 1; }
    if (config.needsMotoristas) { setMotoristas(results[idx]?.data || []); idx += 1; }
    if (config.needsUsuariosVinculaveis) { setUsuarios(Array.isArray(results[idx]?.data) ? results[idx].data : []); idx += 1; }
    if (config.needsDestinos) { setDestinos(Array.isArray(results[idx]?.data) ? results[idx].data : []); }
  }, [config]);

  // Frota Etapa 9 (A9): reler so os destinos (o 400 "Destino nao encontrado" ao salvar a viagem).
  const recarregarDestinos = useCallback(async () => {
    try {
      const res = await api.get('/frotas/destinos');
      setDestinos(Array.isArray(res?.data) ? res.data : []);
    } catch (_) { /* fica a lista que estava */ }
  }, []);

  // Etapa 376: a resposta de um filtro velho que chega depois da do novo e descartada (como nos Relatorios)
  const carga = useRef(0);
  const loadRows = useCallback(async () => {
    const minha = ++carga.current;
    const datas = { data_inicio: dataPronta(filters.data_inicio), data_fim: dataPronta(filters.data_fim) };
    if (avisoDoPeriodoInvertido(datas)) { setLoading(false); return; } // fica a lista do ultimo periodo valido, com o aviso
    setLoading(true);
    try {
      const params = { search, ...filters, ...datas };
      Object.keys(params).forEach((k) => { if (!params[k]) delete params[k]; });
      const res = await api.get(`/frotas/${config.endpoint}`, { params });
      if (minha !== carga.current) return;
      setRows(res.data || []);
    } catch (err) {
      if (minha !== carga.current) return;
      toast.error(err.response?.data?.error || 'Erro ao carregar dados');
      setRows([]);
    } finally {
      if (minha === carga.current) setLoading(false);
    }
  }, [config.endpoint, search, filters]);

  useEffect(() => { loadAux(); }, [loadAux]);
  useEffect(() => { loadRows(); }, [loadRows]);

  const openNew = () => {
    setEditing(null);
    lidasRef.current = null;
    setForm(config.getDefaultForm(meta));
    setShowModal(true);
  };

  const openEdit = (row) => {
    if (config.readOnlyEdit) return;
    setEditing(row);
    const defaults = config.getDefaultForm(meta);
    const merged = { ...defaults };
    Object.keys(defaults).forEach((k) => {
      if (row[k] !== undefined && row[k] !== null) merged[k] = row[k];
    });
    // Registro gravado antes da máscara abre já formatado no campo.
    (config.camposTelefone || []).forEach((k) => {
      if (merged[k]) merged[k] = mascararTelefoneCompleto(merged[k]);
    });
    lidasRef.current = config.leiturasLidas ? Object.fromEntries(config.leiturasLidas.map((k) => [k, merged[k] ?? null])) : null;
    setForm(merged);
    setShowModal(true);
  };

  // Frota Etapa 14 (RN-F14.09/12): a entidade traduz a resposta em avisos (a manutencao: o veiculo voltou, entrou ou continua)
  const mostrarAvisos = (data) => {
    if (!config.avisosDaResposta) return;
    config.avisosDaResposta(data).forEach((a) => (a.tipo === 'warning' ? toast.warning : toast.info)(a.texto));
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Confirma a exclusão deste registro?')) return;
    try {
      const resp = await api.delete(`/frotas/${config.endpoint}/${id}`);
      toast.success('Registro excluído');
      mostrarAvisos(resp?.data);
      loadRows();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao excluir');
    }
  };

  const handleAprovarViagem = async (id) => {
    try {
      await api.post(`/frotas/viagens/${id}/aprovar`);
      toast.success('Viagem aprovada');
      loadRows();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao aprovar');
    }
  };

  /**
   * Frota Etapa 11 (RN-F11.09, Fase 2): o 409 LEITURA_MUDOU — um motorista lancou outro numero com o cadastro aberto. O campo que o
   * gestor mexeu fica como ele digitou e o lido passa a ser o de agora (salvar de novo grava o dele, conferido). O campo NAO mexido
   * passa a mostrar o numero de agora (lido e formulario): trocar so o lido faria o numero velho do formulario contar como mexido e
   * descer a leitura na segunda gravacao.
   */
  const aoMudarLeitura = (atuais) => {
    if (!lidasRef.current || !atuais || typeof atuais !== 'object') return;
    const lidas = { ...lidasRef.current };
    const naoMexidos = {};
    Object.keys(lidas).forEach((k) => {
      if (atuais[k] === undefined) return;
      const v = form[k];
      // Frota Etapa 13 (RN-F13.10): o Status (config.leiturasDeTexto) compara texto aparado; o km e o horimetro, numero
      const deTexto = (config.leiturasDeTexto || []).includes(k);
      const mexido = !(v == null || v === '')
        && (deTexto ? String(v).trim() !== String(lidas[k] ?? '').trim() : Number(v) !== Number(lidas[k] ?? 0));
      if (!mexido) naoMexidos[k] = atuais[k];
      lidas[k] = atuais[k];
    });
    lidasRef.current = lidas;
    if (Object.keys(naoMexidos).length) setForm((f) => ({ ...f, ...naoMexidos }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    salvar(false);
  };

  // Etapa 357 (RN-357.06): `confirmarLeituraMenor` reenvia o mesmo formulario com confirmar_km_menor: true (so ao criar)
  const salvar = async (confirmarLeituraMenor) => {
    setSaving(true);
    try {
      const payload = { ...form };
      Object.keys(payload).forEach((k) => {
        if (payload[k] === '') payload[k] = null;
      });
      ['veiculo_id', 'motorista_id', 'tipo_id', 'ano', 'alerta_dias_antes', 'pontos', 'requisicao_almox_id', 'consumo_medio_esperado', 'consumo_lh_esperado', 'horimetro_atual', 'usuario_id',
        // Frota Etapa 9 (A3): o id do destino escolhido na Viagem vai como numero (o servidor tambem aceita string de digitos).
        'destino_id'].forEach((k) => {
        if (payload[k] != null && payload[k] !== '') payload[k] = Number(payload[k]);
      });
      ['pneus_ok', 'oleo_ok', 'luzes_ok', 'freios_ok', 'extintor_ok', 'documentos_ok', 'limpeza_ok'].forEach((k) => {
        if (payload[k] !== undefined) payload[k] = payload[k] ? 1 : 0;
      });

      if (editing?.id) {
        if (lidasRef.current) payload.leituras_lidas = { ...lidasRef.current };
        const resp = await api.put(`/frotas/${config.endpoint}/${editing.id}`, payload);
        toast.success('Registro atualizado');
        mostrarAvisos(resp?.data);
      } else {
        if (confirmarLeituraMenor) payload.confirmar_km_menor = true;
        const resp = await api.post(`/frotas/${config.endpoint}`, payload);
        toast.success('Registro criado');
        mostrarAvisos(resp?.data);
      }
      setShowModal(false);
      loadRows();
    } catch (err) {
      const code = err.response?.data?.code;
      if (!editing?.id && err.response?.status === 409 && CODES_DA_PERGUNTA.includes(code)) {
        setLeituraMenor({ texto: err.response.data.error, maior: CODES_MUITO_MAIOR.includes(code) });
        return;
      }
      toast.error(err.response?.data?.error || 'Erro ao salvar');
      if (err.response?.status === 409 && err.response?.data?.code === 'LEITURA_MUDOU') aoMudarLeitura(err.response.data.leituras_atuais);
      // Frota Etapa 9 (A9): a entidade reage a recusa (a Viagem recarrega os destinos e limpa a selecao no "Destino nao encontrado").
      if (config.aoFalharSalvar) config.aoFalharSalvar(err, { form, setForm, editing, recarregarDestinos });
    } finally {
      setSaving(false);
    }
  };

  // Frota Etapa 7 (RN-F7.01/02): o render de coluna recebe o contexto da lista — o recarregar e se quem olha e o gestor
  // (ADMIN_FROTA; o `podeAlterar` acima deixa o MOTORISTA passar). Os renders existentes ignoram o 2o argumento.
  const ehGestor = perfilFrota(getEffectiveUser(user)) === PERFIS_FROTA.ADMIN_FROTA;
  const renderCell = (col, row) => {
    if (col.render) return col.render(row, { recarregar: loadRows, ehGestor });
    const val = col.format ? col.format(row) : (row[col.key] ?? '-');
    if (col.badge) {
      const cls = String(row[col.key] || '').toLowerCase().replace(/\s/g, '_');
      return <span className={`frotas-badge frotas-badge-${cls}`}>{rotuloDoSelo(row[col.key])}</span>;
    }
    if (col.bold) return <strong>{val}</strong>;
    return val;
  };

  const aux = { usuarios, editing, destinos, setDestinos, recarregarDestinos };
  const formFields = config.formFields(meta, form, setForm, veiculos, motoristas, aux);
  const ehCampoTelefone = (key) => (config.camposTelefone || []).includes(key);

  if (!config) return <div className="frotas-page">Entidade não configurada.</div>;

  return (
    <div className="frotas-page">
      <FrotasPageHeader
        title={config.title}
        subtitle={config.subtitle}
        breadcrumbs={[{ label: config.breadcrumb }]}
        /* Etapa 356 (C5, RN-356.03): a entidade sem botao de criar (o Checklist: o registro novo e o do portal) */
        actions={podeAlterar && !config.semNovo ? (
          <button type="button" className="frotas-btn frotas-btn-primary" onClick={openNew}>
            <FiPlus /> {config.newLabel}
          </button>
        ) : null}
      />

      <div className="frotas-toolbar">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', flex: 1 }}>
          <div className="frotas-search">
            <FiSearch />
            <input
              type="text"
              placeholder={config.searchPlaceholder}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {(config.filters || []).map((f) => (
            <select
              key={f.key}
              className="frotas-filter-select"
              value={filters[f.key] || ''}
              onChange={(e) => setFilters((prev) => ({ ...prev, [f.key]: e.target.value }))}
            >
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          ))}
          {/* Etapa 376 (RN-376.03): o filtro vale no servidor, sobre a lista inteira */}
          {config.filtroVeiculoPeriodo && (
            <>
              <select
                className="frotas-filter-select"
                aria-label="Filtrar por veículo"
                value={filters.veiculo_id || ''}
                onChange={(e) => setFilters((prev) => ({ ...prev, veiculo_id: e.target.value }))}
              >
                <option value="">Todos os veículos</option>
                {veiculos.map((v) => <option key={v.id} value={v.id}>{v.placa}</option>)}
                {filters.veiculo_id && !veiculos.some((v) => String(v.id) === String(filters.veiculo_id)) && (
                  // o excluido saiu do cadastro, mas a viagem aberta dele ainda chega pelo alerta do painel
                  <option value={filters.veiculo_id}>
                    {rows.find((r) => String(r.veiculo_id) === String(filters.veiculo_id))?.placa || 'Veículo fora do cadastro'}
                  </option>
                )}
              </select>
              {[['data_inicio', 'De'], ['data_fim', 'Até']].map(([k, rotulo]) => (
                <label key={k} className="frotas-filtro-data">
                  {rotulo}
                  <input
                    type="date"
                    className="frotas-filter-select"
                    value={filters[k] || ''}
                    onChange={(e) => setFilters((prev) => ({ ...prev, [k]: e.target.value }))}
                  />
                </label>
              ))}
              {(search || Object.values(filters).some(Boolean)) && (
                <button type="button" className="frotas-btn frotas-btn-secondary frotas-btn-sm"
                  onClick={() => { setSearch(''); setFilters({}); }}>
                  Limpar filtros
                </button>
              )}
            </>
          )}
        </div>
      </div>
      {periodoInvertido && (
        <p className="frotas-aviso-linha frotas-periodo-invertido" role="alert" data-testid="periodo-invertido">{periodoInvertido}</p>
      )}

      <div className="frotas-section">
        <div className="frotas-table-wrap">
          {loading ? (
            <div className="frotas-empty">Carregando...</div>
          ) : (
            <table className="frotas-table">
              <thead>
                <tr>
                  {config.columns.map((c) => <th key={c.key}>{c.label}</th>)}
                  {podeAlterar && <th>Ações</th>}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr><td colSpan={config.columns.length + (podeAlterar ? 1 : 0)} className="frotas-empty">Nenhum registro encontrado</td></tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.id}>
                      {config.columns.map((c) => (
                        <td key={c.key}>{renderCell(c, row)}</td>
                      ))}
                      {podeAlterar && (
                      <td>
                        <div className="frotas-actions">
                          {/* Frota Etapa 6: acoes proprias da entidade (componente opcional; recebe a linha e o recarregar da lista). */}
                          {config.AcoesDaLinha && <config.AcoesDaLinha row={row} recarregar={loadRows} />}
                          {!config.readOnlyEdit && (
                            <button type="button" className="frotas-action-btn" onClick={() => openEdit(row)} title="Editar">
                              <FiEdit size={14} />
                            </button>
                          )}
                          {config.extraActions && row.status === 'solicitada' && (
                            <button type="button" className="frotas-action-btn" onClick={() => handleAprovarViagem(row.id)} title="Aprovar">
                              <FiCheck size={14} />
                            </button>
                          )}
                          <button type="button" className="frotas-action-btn danger" onClick={() => handleDelete(row.id)} title="Excluir">
                            <FiTrash2 size={14} />
                          </button>
                        </div>
                      </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {showModal && (
        <div className="frotas-modal-overlay" onClick={() => setShowModal(false)}>
          <div className="frotas-modal" onClick={(e) => e.stopPropagation()}>
            <div className="frotas-modal-header">
              <h2>{editing ? 'Editar' : config.newLabel}</h2>
              <button type="button" className="frotas-action-btn" onClick={() => setShowModal(false)}><FiX /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="frotas-modal-body">
                <div className="frotas-form-grid">
                  {formFields.map((field) => {
                    // Frota Etapa 9: campo que a propria entidade desenha (endereco do destino, origem e destino da viagem). O componente
                    // devolve itens do grid (um ou mais .frotas-form-group) e mexe no form pelo setForm.
                    if (field.type === 'componente') {
                      const Componente = field.Componente;
                      return <Componente key={field.key} form={form} setForm={setForm} editing={editing} aux={aux} meta={meta} />;
                    }
                    if (field.type === 'checks') {
                      return (
                        <div key={field.key} className="frotas-form-group full">
                          <label>{field.label}</label>
                          <div className="frotas-check-grid">
                            {field.items.map((item) => (
                              <label key={item.key} className="frotas-check-item">
                                <input
                                  type="checkbox"
                                  checked={!!form[item.key]}
                                  onChange={(e) => setForm((f) => ({ ...f, [item.key]: e.target.checked ? 1 : 0 }))}
                                />
                                {item.label}
                              </label>
                            ))}
                          </div>
                        </div>
                      );
                    }
                    return (
                      <div key={field.key} className={`frotas-form-group ${field.full ? 'full' : ''}`}>
                        <label>{field.label}</label>
                        {field.type === 'select' ? (
                          <select
                            value={form[field.key] ?? ''}
                            required={field.required}
                            onChange={(e) => setForm((f) => ({ ...f, [field.key]: e.target.value }))}
                          >
                            <option value="">{field.placeholder || 'Selecione...'}</option>
                            {(field.options || []).map((o) => (
                              <option key={o.value} value={o.value}>{o.label}</option>
                            ))}
                          </select>
                        ) : field.type === 'textarea' ? (
                          <textarea
                            value={form[field.key] ?? ''}
                            onChange={(e) => setForm((f) => ({ ...f, [field.key]: e.target.value }))}
                          />
                        ) : ehCampoTelefone(field.key) ? (
                          <input
                            type="text"
                            value={form[field.key] ?? ''}
                            required={field.required}
                            placeholder="(00) 00000-0000"
                            inputMode="tel"
                            maxLength={15}
                            onChange={(e) => setForm((f) => ({ ...f, [field.key]: mascararTelefoneDigitando(e.target.value) }))}
                          />
                        ) : (
                          <input
                            type={field.type || 'text'}
                            step={field.step}
                            value={form[field.key] ?? ''}
                            required={field.required}
                            onChange={(e) => setForm((f) => ({ ...f, [field.key]: e.target.value }))}
                          />
                        )}
                        {/* Frota Etapa 2 (RN-F2.09): aviso do campo (string|null), dado pela config; nao bloqueia o salvar. */}
                        {field.aviso && <div className="frotas-aviso-campo" role="note">{field.aviso}</div>}
                      </div>
                    );
                  })}
                </div>
              </div>
              {leituraMenor && (
                <div className="frotas-aviso-campo" role="alert" data-testid="aviso-leitura-menor" style={{ margin: '0 20px 12px' }}>
                  <div>{leituraMenor.texto}</div>
                  <div style={{ marginTop: 4 }}>{leituraMenor.maior ? DICA_MUITO_MAIOR : DICA_MENOR}</div>
                  <button type="button" className="frotas-btn frotas-btn-secondary" style={{ marginTop: 8 }} disabled={saving}
                    onClick={() => salvar(true)}>Confirmar mesmo assim</button>
                </div>
              )}
              <div className="frotas-modal-footer">
                <button type="button" className="frotas-btn frotas-btn-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
                <button type="submit" className="frotas-btn frotas-btn-primary" disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const FrotasVeiculos = () => <FrotasEntityPage entityKey="veiculos" />;
export const FrotasMotoristas = () => <FrotasEntityPage entityKey="motoristas" />;
export const FrotasManutencoes = () => <FrotasEntityPage entityKey="manutencoes" />;
export const FrotasAbastecimentos = () => <FrotasEntityPage entityKey="abastecimentos" />;
export const FrotasMultas = () => <FrotasEntityPage entityKey="multas" />;
export const FrotasDocumentos = () => <FrotasEntityPage entityKey="documentos" />;
export const FrotasViagens = () => <FrotasEntityPage entityKey="viagens" />;
export const FrotasChecklists = () => <FrotasEntityPage entityKey="checklists" />;
// Frota Etapa 8 (RN-F8.36): destinos cadastrados — a tela do gestor para corrigir, desativar e reativar o que o portal cadastra.
export const FrotasDestinos = () => <FrotasEntityPage entityKey="destinos" />;

export default FrotasEntityPage;
