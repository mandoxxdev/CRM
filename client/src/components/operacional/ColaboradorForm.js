import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { FiX, FiSave } from 'react-icons/fi';
import { mascararTelefoneDigitando, mascararTelefoneCompleto } from '../../utils/telefone';
import { useAuth } from '../../context/AuthContext';
import { isSystemAdmin, isModuleAdmin } from '../../utils/systemPermissions';
import './Operacional.css';

export const SO_ADM_EMAIL = 'Só o administrador do sistema ou do Operacional muda o e-mail do colaborador.';

const ColaboradorForm = ({ colaborador, onClose }) => {
  // CPF e salário: só o administrador do sistema ou do Operacional vê e grava (o servidor não os manda aos demais e ignora o que vier).
  const { user } = useAuth();
  const veDadosPessoais = isSystemAdmin(user) || isModuleAdmin(user, 'operacional');
  const [formData, setFormData] = useState({
    nome: '',
    cpf: '',
    matricula: '',
    cargo: '',
    setor: '',
    telefone: '',
    email: '',
    data_admissao: '',
    salario_base: '',
    tipo_contrato: 'clt',
    status: 'ativo',
    disponivel: 1,
    observacoes: '',
    usuario_id: ''
  });
  const [loading, setLoading] = useState(false);
  // Continuacao 3 (Etapa 381, B1916): o usuário do sistema que é este colaborador (a própria hora extra). A lista de usuários é dado
  // pessoal: só quem administra o Operacional a carrega; quem decide quem grava é o servidor.
  const [usuarios, setUsuarios] = useState([]);
  useEffect(() => {
    if (!veDadosPessoais) return undefined;
    let vivo = true;
    (async () => {
      try {
        const r = await api.get('/usuarios');
        if (vivo) setUsuarios(Array.isArray(r?.data) ? r.data : []);
      } catch (_) {
        if (vivo) setUsuarios([]);
      }
    })();
    return () => { vivo = false; };
  }, [veDadosPessoais]);
  const ligadoId = formData.usuario_id === '' ? '' : String(formData.usuario_id);
  const opcoesDeUsuario = usuarios.filter((u) => Number(u.ativo) !== 0 || String(u.id) === ligadoId);
  const ligadoForaDaLista = ligadoId !== '' && !opcoesDeUsuario.some((u) => String(u.id) === ligadoId);

  useEffect(() => {
    if (colaborador) {
      setFormData({
        nome: colaborador.nome || '',
        cpf: colaborador.cpf || '',
        matricula: colaborador.matricula || '',
        cargo: colaborador.cargo || '',
        setor: colaborador.setor || '',
        // Cadastro antigo veio sem máscara: formata na abertura da edição.
        telefone: mascararTelefoneCompleto(colaborador.telefone),
        email: colaborador.email || '',
        data_admissao: colaborador.data_admissao ? colaborador.data_admissao.split('T')[0] : '',
        salario_base: colaborador.salario_base || '',
        tipo_contrato: colaborador.tipo_contrato || 'clt',
        status: colaborador.status || 'ativo',
        disponivel: colaborador.disponivel !== undefined ? colaborador.disponivel : 1,
        observacoes: colaborador.observacoes || '',
        usuario_id: colaborador.usuario_id != null ? String(colaborador.usuario_id) : ''
      });
    }
  }, [colaborador]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    // Etapa 384 (RN-384.04): o e-mail tambem (decide de quem e a hora extra) — so quem administra o manda
    const { cpf, salario_base, usuario_id, email, ...comuns } = formData;
    const corpo = veDadosPessoais ? formData : comuns;
    try {
      if (colaborador) {
        await api.put(`/operacional/colaboradores/${colaborador.id}`, corpo);
        toast.success('Colaborador atualizado com sucesso');
      } else {
        await api.post('/operacional/colaboradores', corpo);
        toast.success('Colaborador criado com sucesso');
      }
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Erro ao salvar colaborador');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="operacional-form">
      <div className="form-header">
        <h2>{colaborador ? 'Editar Colaborador' : 'Novo Colaborador'}</h2>
        <button className="btn-icon" onClick={onClose}><FiX /></button>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="form-grid">
          <div className="form-group">
            <label>Nome *</label>
            <input type="text" value={formData.nome} onChange={(e) => setFormData({ ...formData, nome: e.target.value })} required />
          </div>
          {veDadosPessoais && <div className="form-group">
            <label>CPF</label>
            <input type="text" value={formData.cpf} onChange={(e) => setFormData({ ...formData, cpf: e.target.value })} />
          </div>}
          <div className="form-group">
            <label>Matrícula</label>
            <input type="text" value={formData.matricula} onChange={(e) => setFormData({ ...formData, matricula: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Cargo</label>
            <input type="text" value={formData.cargo} onChange={(e) => setFormData({ ...formData, cargo: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Setor</label>
            <input type="text" value={formData.setor} onChange={(e) => setFormData({ ...formData, setor: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Telefone</label>
            <input type="text" value={formData.telefone} onChange={(e) => setFormData({ ...formData, telefone: mascararTelefoneDigitando(e.target.value) })} placeholder="(00) 00000-0000" inputMode="tel" maxLength={15} />
          </div>
          <div className="form-group">
            <label>Email</label>
            <input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              disabled={!veDadosPessoais} title={veDadosPessoais ? undefined : SO_ADM_EMAIL} />
          </div>
          <div className="form-group">
            <label>Data de Admissão</label>
            <input type="date" value={formData.data_admissao} onChange={(e) => setFormData({ ...formData, data_admissao: e.target.value })} />
          </div>
          {veDadosPessoais && <div className="form-group">
            <label>Salário Base</label>
            <input type="number" step="0.01" value={formData.salario_base} onChange={(e) => setFormData({ ...formData, salario_base: e.target.value })} />
          </div>}
          <div className="form-group">
            <label>Tipo de Contrato</label>
            <select value={formData.tipo_contrato} onChange={(e) => setFormData({ ...formData, tipo_contrato: e.target.value })}>
              <option value="clt">CLT</option>
              <option value="pj">PJ</option>
              <option value="estagiario">Estagiário</option>
              <option value="terceirizado">Terceirizado</option>
            </select>
          </div>
          <div className="form-group">
            <label>Status</label>
            <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })}>
              <option value="ativo">Ativo</option>
              <option value="inativo">Inativo</option>
            </select>
          </div>
          {veDadosPessoais && <div className="form-group">
            <label>Usuário do sistema</label>
            <select value={ligadoId} onChange={(e) => setFormData({ ...formData, usuario_id: e.target.value })}>
              <option value="">Nenhum</option>
              {opcoesDeUsuario.map((u) => (
                <option key={u.id} value={String(u.id)}>{u.nome}{u.email ? ` (${u.email})` : ''}{Number(u.ativo) === 0 ? ' — inativo' : ''}</option>
              ))}
              {ligadoForaDaLista && <option value={ligadoId}>Usuário nº {ligadoId}</option>}
            </select>
          </div>}
          <div className="form-group">
            <label>Disponível</label>
            <select value={formData.disponivel} onChange={(e) => setFormData({ ...formData, disponivel: parseInt(e.target.value) })}>
              <option value={1}>Sim</option>
              <option value={0}>Não</option>
            </select>
          </div>
        </div>
        <div className="form-group">
          <label>Observações</label>
          <textarea value={formData.observacoes} onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })} rows="3" />
        </div>
        <div className="form-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn-primary" disabled={loading}><FiSave /> {loading ? 'Salvando...' : 'Salvar'}</button>
        </div>
      </form>
    </div>
  );
};

export default ColaboradorForm;
