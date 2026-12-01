import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { caminhoDoProdutoPeloCodigo } from '../utils/produtoPeloCodigo';
import { toast } from 'react-toastify';
import { abrirPdfProtegidoNaJanela, LITERAL_ERRO_PDF_OS } from '../utils/baixarArquivoProtegido';
import { FiX, FiSave, FiFileText, FiHash, FiTag, FiAlertCircle, FiCalendar, FiUser, FiTrendingUp, FiArrowLeft, FiDownload, FiExternalLink } from 'react-icons/fi';
import './PreviewOSEditavel.css';
import './OSDetalhesForm.css';
import { formatarDataDoBanco } from '../utils/dataLocal';

const OSDetalhesForm = ({ os, onClose, isFromComercial = false }) => {
  const navigate = useNavigate();
  const [itensComEspecificacoes, setItensComEspecificacoes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editandoItem, setEditandoItem] = useState(null);
  const [itemEditandoIndex, setItemEditandoIndex] = useState(null);
  const [proposta, setProposta] = useState(null);
  // A prop `os` nao e recarregada depois de "Gerar PDF": sem isto o "VER PDF" nao apareceria na
  // primeira geracao, e o toast do bloqueador de pop-up mandaria clicar num botao inexistente.
  const [pdfGerado, setPdfGerado] = useState(false);
  // Revisao adversarial da Etapa 81: duplo clique em "VER PDF" abria duas abas e baixava duas vezes.
  // O state desabilita o botao; o ref barra o 2o clique que chega antes do re-render.
  const [abrindoPdf, setAbrindoPdf] = useState(false);
  const abrindoPdfRef = useRef(false);
  // Etapa 290 (C563, B1690): de onde vieram os itens — 'os' (os_itens: as especificacoes se gravam no item) ou 'proposta' (so leitura)
  const [origemItens, setOrigemItens] = useState(null);
  // Fase 2 I2: duplo clique no SALVAR mandava dois PUT com a mesma base e o segundo tomava 409 'outra pessoa'
  const salvandoRef = useRef(false);

  useEffect(() => {
    if (os) {
      loadPropostaEItens();
    }
  }, [os]);

  const loadPropostaEItens = async () => {
    try {
      let itensParaProcessar = [];
      // Fase 5 (achado 5): a falha ao ler os itens da OS nao e "os itens vem da proposta"
      let falhouItensDaOs = false;

      // Primeiro tentar buscar itens da OS (os_itens)
      try {
        const osItensResponse = await api.get(`/operacional/ordens-servico/${os.id}/itens`);
        if (osItensResponse.data && osItensResponse.data.length > 0) {
          itensParaProcessar = osItensResponse.data.map(item => {
            // Extrair especificações técnicas de observacoes se existir
            let especsFromObservacoes = {};
            if (item.observacoes) {
              try {
                const obs = typeof item.observacoes === 'string' ? JSON.parse(item.observacoes) : item.observacoes;
                if (obs.especificacoes_tecnicas) {
                  especsFromObservacoes = typeof obs.especificacoes_tecnicas === 'string' 
                    ? JSON.parse(obs.especificacoes_tecnicas) 
                    : obs.especificacoes_tecnicas;
                }
                // Também usar codigo_produto de observacoes se não estiver no item
                if (!item.codigo_produto && obs.codigo_produto) {
                  item.codigo_produto = obs.codigo_produto;
                }
              } catch (e) {
                console.warn('Erro ao parsear observacoes:', e);
              }
            }

            return {
              ...item,
              codigo_produto: item.codigo_produto || item.codigo,
              descricao: item.descricao || item.produto_nome,
              quantidade: item.quantidade || 1,
              unidade: item.unidade || 'un',
              especificacoes_tecnicas_salvas: especsFromObservacoes, // Guardar para usar depois
              // Etapa 290 (RN-290.05): o texto que a tela carregou — a base que o salvar manda para o servidor conferir
              _observacoes_base: item.observacoes === undefined ? null : item.observacoes
            };
          });
        }
      } catch (error) {
        console.log('Itens da OS não encontrados, tentando buscar da proposta...');
        falhouItensDaOs = true;
      }

      setOrigemItens(itensParaProcessar.length > 0 ? 'os' : null);

      // Se não encontrou itens da OS, buscar da proposta
      if (itensParaProcessar.length === 0 && os.proposta_id) {
        try {
          const propostaResponse = await api.get(`/propostas/${os.proposta_id}`);
          const propostaData = propostaResponse.data;
          setProposta(propostaData);
          
          if (propostaData.itens && propostaData.itens.length > 0) {
            itensParaProcessar = propostaData.itens;
            setOrigemItens(falhouItensDaOs ? 'erro' : 'proposta');
          }
        } catch (error) {
          console.error('Erro ao buscar proposta:', error);
        }
      }

      // Buscar especificações técnicas de cada item
      if (itensParaProcessar.length > 0) {
        const itensComEspecs = await Promise.all(
          itensParaProcessar.map(async (item) => {
            const codigoProduto = item.codigo_produto || item.codigo;
            
            if (codigoProduto) {
              try {
                const produtoResponse = await api.get(caminhoDoProdutoPeloCodigo(codigoProduto));
                const produto = produtoResponse.data;
                console.log(`Produto encontrado para código ${codigoProduto}:`, produto);
                
                // Parsear especificações técnicas
                let especs = {};
                if (produto.especificacoes_tecnicas) {
                  try {
                    if (typeof produto.especificacoes_tecnicas === 'string') {
                      const trimmed = produto.especificacoes_tecnicas.trim();
                      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
                        especs = JSON.parse(produto.especificacoes_tecnicas);
                      } else {
                        especs = { descricao: produto.especificacoes_tecnicas };
                      }
                    } else if (typeof produto.especificacoes_tecnicas === 'object') {
                      especs = produto.especificacoes_tecnicas;
                    }
                    console.log(`Especificações do produto ${codigoProduto}:`, especs);
                  } catch (e) {
                    console.error(`Erro ao parsear especificações do produto ${codigoProduto}:`, e);
                    especs = { descricao: produto.especificacoes_tecnicas };
                  }
                }

                // Se o item tem descritivo_tecnico, usar ele também (mesclar)
                if (item.descritivo_tecnico) {
                  try {
                    const descritivo = typeof item.descritivo_tecnico === 'string' 
                      ? JSON.parse(item.descritivo_tecnico) 
                      : item.descritivo_tecnico;
                    especs = { ...especs, ...descritivo };
                    console.log(`Descritivo técnico do item mesclado:`, especs);
                  } catch (e) {
                    especs.descricao = item.descritivo_tecnico;
                  }
                }

                // Mesclar com especificações salvas em observacoes (prioridade maior)
                if (item.especificacoes_tecnicas_salvas && Object.keys(item.especificacoes_tecnicas_salvas).length > 0) {
                  especs = { ...especs, ...item.especificacoes_tecnicas_salvas };
                  console.log(`Especificações de observacoes mescladas:`, especs);
                }

                return {
                  ...item,
                  produto_nome: produto.nome || item.descricao || item.produto_nome,
                  produto_imagem: produto.imagem || item.produto_imagem,
                  especificacoes_tecnicas: especs
                };
              } catch (error) {
                console.error(`Erro ao buscar produto ${codigoProduto}:`, error);
                return {
                  ...item,
                  produto_nome: item.descricao || item.produto_nome || 'Produto sem nome',
                  descricao: item.descricao || item.produto_nome || 'Sem descrição',
                  // Etapa 290 (RN-290.07): produto nao achado — as gravadas no item continuam valendo (antes sumiam ao reabrir)
                  especificacoes_tecnicas: {
                    ...(item.descritivo_tecnico ?
                      (typeof item.descritivo_tecnico === 'string' ?
                        (item.descritivo_tecnico.startsWith('{') ? JSON.parse(item.descritivo_tecnico) : { descricao: item.descritivo_tecnico })
                        : item.descritivo_tecnico)
                      : {}),
                    ...(item.especificacoes_tecnicas_salvas || {})
                  }
                };
              }
            } else {
              // Se não tem código, tentar usar descritivo_tecnico se existir
              let especs = {};
              if (item.descritivo_tecnico) {
                try {
                  especs = typeof item.descritivo_tecnico === 'string' 
                    ? (item.descritivo_tecnico.startsWith('{') ? JSON.parse(item.descritivo_tecnico) : { descricao: item.descritivo_tecnico })
                    : item.descritivo_tecnico;
                } catch (e) {
                  especs = { descricao: item.descritivo_tecnico };
                }
              }
              
              return {
                ...item,
                produto_nome: item.descricao || item.produto_nome || 'Produto sem nome',
                descricao: item.descricao || item.produto_nome || 'Sem descrição',
                especificacoes_tecnicas: { ...especs, ...(item.especificacoes_tecnicas_salvas || {}) }
              };
            }
          })
        );
        
        console.log('Itens processados:', itensComEspecs);
        setItensComEspecificacoes(itensComEspecs);
      } else {
        console.log('Nenhum item encontrado para processar');
      }
    } catch (error) {
      console.error('Erro ao carregar itens:', error);
      toast.error('Erro ao carregar itens da OS');
    }
  };

  const handleClose = () => {
    if (onClose) {
      onClose();
    } else {
      navigate(isFromComercial ? '/comercial/ordens-servico' : '/fabrica/ordens-servico');
    }
  };

  const handleEditarEspecificacao = (itemIndex, campo, valor) => {
    // Fase 5 (achado 1): editar com o salvar em andamento perdia a edicao (o fim do salvar desmarcava o item)
    if (salvandoRef.current) return;
    const novosItens = [...itensComEspecificacoes];
    if (!novosItens[itemIndex].especificacoes_tecnicas) {
      novosItens[itemIndex].especificacoes_tecnicas = {};
    }
    novosItens[itemIndex].especificacoes_tecnicas[campo] = valor;
    novosItens[itemIndex]._editado = true;
    setItensComEspecificacoes(novosItens);
  };

  // Etapa 290 (C563, RN-290.08..10): antes so mostrava o sucesso, sem chamar o servidor. Grava cada item editado (o conjunto inteiro
  // que a tela mostra, B1689), um por vez; para no primeiro recusado (os seguintes continuam editados para o proximo salvar).
  const handleSalvar = async () => {
    if (origemItens !== 'os' || salvandoRef.current) return;
    const indices = itensComEspecificacoes.map((it, i) => (it._editado ? i : -1)).filter((i) => i >= 0);
    if (indices.length === 0) {
      toast.info('Nenhuma alteração para salvar.');
      return;
    }
    salvandoRef.current = true;
    setLoading(true);
    let atuais = itensComEspecificacoes;
    try {
      for (const i of indices) {
        const item = atuais[i];
        const resp = await api.put(`/operacional/ordens-servico/${os.id}/itens/${item.id}/especificacoes`, {
          especificacoes_tecnicas: item.especificacoes_tecnicas || {},
          observacoes_lidas: item._observacoes_base === undefined ? null : item._observacoes_base,
        });
        atuais = atuais.map((it, k) => (k === i ? { ...it, _editado: false, _observacoes_base: resp.data.observacoes } : it));
        setItensComEspecificacoes(atuais);
      }
      toast.success('Alterações salvas com sucesso');
    } catch (error) {
      console.error('Erro ao salvar:', error);
      toast.error(error.response?.data?.error || 'Erro ao salvar alterações');
    } finally {
      salvandoRef.current = false;
      setLoading(false);
    }
  };

  // Etapa 81 (RN-81.05): o PDF da OS so sai por `GET /operacional/ordens-servico/:id/pdf`
  // (autenticada). A aba e aberta NO CLIQUE, antes de qualquer espera — aberta depois, cai fora da
  // janela de ativacao do navegador e o bloqueador de pop-up a engole (revisao do plano, F8).
  const urlPdfOS = () => `/operacional/ordens-servico/${os.id}/pdf`;

  const handleVerPDF = async () => {
    if (!os || !os.id || abrindoPdfRef.current) return;
    const janela = window.open('', '_blank');
    if (!janela) {
      toast.error('Permita pop-ups para abrir o PDF da OS.');
      return;
    }
    abrindoPdfRef.current = true;
    setAbrindoPdf(true);
    try {
      await abrirPdfProtegidoNaJanela(api, urlPdfOS(), janela, { mensagemPadrao: LITERAL_ERRO_PDF_OS });
    } catch (error) {
      janela.close();
      toast.error(error.message);
    } finally {
      abrindoPdfRef.current = false;
      setAbrindoPdf(false);
    }
  };

  const handleGerarPDF = async () => {
    // Fase 5 (achado 2): o PDF sai do que esta gravado — com alteracao nao salva, ele sairia sem ela dizendo "gerado com sucesso"
    if (itensComEspecificacoes.some((it) => it._editado)) {
      toast.warning('Há alterações não salvas nas especificações: clique em SALVAR ALTERAÇÕES antes de gerar o PDF.');
      return;
    }
    if (!os || !os.id) {
      toast.error('OS não encontrada');
      return;
    }

    const janela = window.open('', '_blank');
    setLoading(true);
    try {
      let response;
      try {
        response = await api.post(`/operacional/ordens-servico/${os.id}/gerar-pdf`);
      } catch (error) {
        console.error('Erro ao gerar PDF:', error);
        throw new Error(error.response?.data?.error || 'Erro ao gerar PDF');
      }
      if (!response.data || !response.data.pdf_url) {
        throw new Error('Erro ao gerar PDF');
      }
      setPdfGerado(true);
      if (!janela || janela.closed) {
        // Bloqueador de pop-up, ou o usuario fechou a aba em branco durante a geracao (revisao
        // adversarial): o PDF esta salvo, o botao "VER PDF" abre por um clique novo.
        toast.success('PDF gerado — clique em VER PDF');
        return;
      }
      await abrirPdfProtegidoNaJanela(api, urlPdfOS(), janela, { mensagemPadrao: LITERAL_ERRO_PDF_OS });
      toast.success('PDF gerado e salvo com sucesso!');
    } catch (error) {
      if (janela) janela.close();
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value || 0);
  };

  // Lista de campos de especificações técnicas
  const camposEspecificacoes = [
    { key: 'material_contato', label: 'Material de Contato' },
    { key: 'motor_central_cv', label: 'Motor Central (CV)' },
    { key: 'motoredutor_central_cv', label: 'Motorredutor Central (CV)' },
    { key: 'motores_laterais_cv', label: 'Motores Laterais (CV)' },
    { key: 'ccm_incluso', label: 'CCM Incluso' },
    { key: 'ccm_tensao', label: 'CCM Tensão' },
    { key: 'celula_carga', label: 'Célula de Carga' },
    { key: 'plc_ihm', label: 'PLC/IHM' },
    { key: 'valvula_saida_tanque', label: 'Válvula Saída Tanque' },
    { key: 'classificacao_area', label: 'Classificação Área' },
    { key: 'densidade', label: 'Densidade' },
    { key: 'viscosidade', label: 'Viscosidade' },
    { key: 'espessura', label: 'Espessura' },
    { key: 'acabamento', label: 'Acabamento' },
    { key: 'diametro', label: 'Diâmetro' },
    { key: 'furacao', label: 'Furação' },
    { key: 'funcao', label: 'Função' },
    { key: 'tratamento_termico', label: 'Tratamento Térmico' },
    { key: 'tratamento_termico_especifico', label: 'Tratamento Térmico Específico' },
    { key: 'velocidade_trabalho', label: 'Velocidade Trabalho' },
    { key: 'velocidade_trabalho_especifica', label: 'Velocidade Trabalho Específica' }
  ];

  const renderEspecificacoesTecnicas = (item, itemIndex) => {
    const especs = item.especificacoes_tecnicas || {};
    
    console.log(`Renderizando especificações para item ${itemIndex}:`, {
      produto: item.produto_nome || item.descricao,
      especificacoes: especs,
      keys: Object.keys(especs),
      temEspecs: Object.keys(especs).length > 0
    });
    
    // Criar lista de todos os campos com valor (pré-definidos + dinâmicos)
    const todosCampos = [];
    
    // Primeiro adicionar campos pré-definidos que têm valor
    camposEspecificacoes.forEach(campo => {
      const valor = especs[campo.key];
      if (valor !== null && valor !== undefined && valor !== '') {
        todosCampos.push({ ...campo, valor });
      }
    });
    
    // Depois adicionar campos dinâmicos que não estão na lista pré-definida
    Object.keys(especs).forEach(key => {
      const valor = especs[key];
      if (valor !== null && valor !== undefined && valor !== '' && 
          !camposEspecificacoes.find(c => c.key === key)) {
        // Formatar o label do campo dinâmico (capitalizar e substituir underscores)
        const label = key
          .split('_')
          .map(word => word.charAt(0).toUpperCase() + word.slice(1))
          .join(' ');
        todosCampos.push({ key, label, valor });
      }
    });

    console.log(`Total de campos com valor para item ${itemIndex}:`, todosCampos.length);

    // Se não há campos com valor, não renderizar nada
    if (todosCampos.length === 0) {
      console.log(`Nenhum campo com valor para item ${itemIndex}`);
      return null;
    }

    return (
      <div className="especificacoes-tecnicas-table">
        <h4>Especificações Técnicas</h4>
        <table>
          <thead>
            <tr>
              <th>Especificação</th>
              <th>Valor</th>
            </tr>
          </thead>
          <tbody>
            {todosCampos.map((campo, idx) => (
              <tr key={campo.key}>
                <td className="spec-label">{campo.label}</td>
                <td className="spec-value">
                  {origemItens !== 'os' ? (
                    <span className="spec-value-leitura">{String(campo.valor)}</span>
                  ) : itemEditandoIndex === itemIndex && editandoItem === campo.key ? (
                    <input
                      type="text"
                      value={campo.valor}
                      onChange={(e) => handleEditarEspecificacao(itemIndex, campo.key, e.target.value)}
                      onBlur={() => {
                        setEditandoItem(null);
                        setItemEditandoIndex(null);
                      }}
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          setEditandoItem(null);
                          setItemEditandoIndex(null);
                        }
                      }}
                      autoFocus
                      className="spec-input"
                    />
                  ) : (
                    <span
                      onClick={() => {
                        if (salvandoRef.current) return;
                        setEditandoItem(campo.key);
                        setItemEditandoIndex(itemIndex);
                      }}
                      className="spec-value-editable"
                      title="Clique para editar"
                    >
                      {String(campo.valor)}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  if (!os) {
    return (
      <div style={{ padding: '40px', textAlign: 'center' }}>
        <p>Carregando...</p>
      </div>
    );
  }

  return (
    <div className="os-detalhes-page">
      <div className="os-detalhes-container-page">
        <div className="preview-os-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button 
              className="btn-back-header" 
              onClick={handleClose}
              style={{ 
                background: 'rgba(255, 255, 255, 0.2)',
                border: 'none',
                color: 'white',
                padding: '8px 12px',
                borderRadius: '6px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '14px',
                fontWeight: '500'
              }}
            >
              <FiArrowLeft /> Voltar
            </button>
            <h2>
              <FiFileText /> {os.numero_os || 'Ordem de Serviço'}
            </h2>
          </div>
          <button className="btn-icon" onClick={handleClose}>
            <FiX />
          </button>
        </div>

        <div className="preview-os-content">
          {/* Informações da OS */}
          <div className="preview-os-info">
            <div className="info-section info-section-os">
              <div className="info-section-header">
                <div className="info-section-icon">
                  <FiFileText />
                </div>
                <h3>Informações da OS</h3>
              </div>
              <div className="info-grid">
                <div className="info-item">
                  <div className="info-item-icon">
                    <FiHash />
                  </div>
                  <div className="info-item-content">
                    <span className="info-item-label">Número OS</span>
                    <span className="info-item-value info-item-value-highlight">{os.numero_os}</span>
                  </div>
                </div>
                <div className="info-item">
                  <div className="info-item-icon">
                    <FiTag />
                  </div>
                  <div className="info-item-content">
                    <span className="info-item-label">Tipo</span>
                    <span className="info-item-value info-item-badge">{os.tipo_os || '-'}</span>
                  </div>
                </div>
                <div className="info-item">
                  <div className="info-item-icon">
                    <FiAlertCircle />
                  </div>
                  <div className="info-item-content">
                    <span className="info-item-label">Prioridade</span>
                    <span className={`info-item-value info-item-badge info-item-priority-${String(os.prioridade || 'normal').trim().toLowerCase()}`}>
                      {os.prioridade || 'Normal'}
                    </span>
                  </div>
                </div>
                <div className="info-item">
                  <div className="info-item-icon">
                    <FiCalendar />
                  </div>
                  <div className="info-item-content">
                    <span className="info-item-label">Data Abertura</span>
                    <span className="info-item-value">
                      {/* Etapa 169 (RN-169.02, B1074): so data — o dia gravado (antes a vespera) */}
                      {formatarDataDoBanco(os.data_abertura, '-', { soData: true })}
                    </span>
                  </div>
                </div>
                {os.data_prevista && (
                  <div className="info-item">
                    <div className="info-item-icon">
                      <FiCalendar />
                    </div>
                    <div className="info-item-content">
                      <span className="info-item-label">Data Prevista</span>
                      <span className="info-item-value">
                        {formatarDataDoBanco(os.data_prevista, '-', { soData: true })}
                      </span>
                    </div>
                  </div>
                )}
                <div className="info-item">
                  <div className="info-item-icon">
                    <FiTag />
                  </div>
                  <div className="info-item-content">
                    <span className="info-item-label">Status</span>
                    <span className="info-item-value info-item-badge">{os.status || 'Pendente'}</span>
                  </div>
                </div>
              </div>
            </div>

            {(proposta || os.cliente_nome) && (
              <div className="info-section info-section-proposta">
                <div className="info-section-header">
                  <div className="info-section-icon">
                    <FiTrendingUp />
                  </div>
                  <h3>Informações da Proposta</h3>
                </div>
                <div className="info-grid">
                  {os.proposta_numero && (
                    <div className="info-item">
                      <div className="info-item-icon">
                        <FiHash />
                      </div>
                      <div className="info-item-content">
                        <span className="info-item-label">Número Proposta</span>
                        <span className="info-item-value info-item-value-highlight">
                          {os.proposta_numero}
                        </span>
                      </div>
                    </div>
                  )}
                  {os.cliente_nome && (
                    <div className="info-item">
                      <div className="info-item-icon">
                        <FiUser />
                      </div>
                      <div className="info-item-content">
                        <span className="info-item-label">Cliente</span>
                        <span className="info-item-value">
                          {os.cliente_nome ? os.cliente_nome.substring(0, 3).toUpperCase() : '-'}
                          {os.cliente_id && ` (${os.cliente_id})`}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Itens com Especificações Técnicas em Formato de Planilha */}
          {itensComEspecificacoes.length > 0 && (
            <div className="preview-os-itens">
              <h3>Itens para Fabricação</h3>
              {origemItens === 'erro' && (
                <p className="os-detalhes-aviso-leitura">
                  Não foi possível carregar os itens desta OS: as especificações abaixo são as da proposta, só para consulta. Recarregue a tela para editar.
                </p>
              )}
              {origemItens === 'proposta' && (
                <p className="os-detalhes-aviso-leitura">
                  Os itens desta OS vêm da proposta: as especificações são só para consulta.
                </p>
              )}
              <div className="itens-list-planilha">
                {itensComEspecificacoes.map((item, index) => {
                  const nomeItem = item.produto_nome || item.descricao || (typeof item.descritivo_tecnico === 'string' && !item.descritivo_tecnico.startsWith('{') ? item.descritivo_tecnico : '') || 'Item sem descrição';
                  
                  return (
                    <div key={index} className="item-planilha-container">
                      {/* Cabeçalho do Item com Foto */}
                      <div className="item-planilha-header">
                        <div className="item-planilha-info">
                          {item.produto_imagem && (
                            <div className="item-planilha-image">
                              <img
                                src={`${api.defaults.baseURL}/uploads/produtos/${item.produto_imagem}`}
                                alt={nomeItem}
                                onError={(e) => {
                                  e.target.style.display = 'none';
                                }}
                              />
                            </div>
                          )}
                          <div className="item-planilha-dados">
                            <h4>Item {index + 1}: {nomeItem}</h4>
                            <div className="item-planilha-meta">
                              <span><strong>Quantidade:</strong> {item.quantidade || 1} {item.unidade || 'un'}</span>
                              {(item.codigo_produto || item.codigo) && (
                                <span><strong>Código:</strong> {item.codigo_produto || item.codigo}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Tabela Completa de Especificações Técnicas */}
                      {renderEspecificacoesTecnicas(item, index)}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Descrição e Observações */}
          {(os.descricao || os.observacoes) && (
            <div className="preview-os-observacoes">
              {os.descricao && (
                <div className="observacao-section">
                  <strong>Descrição:</strong>
                  <p>{os.descricao}</p>
                </div>
              )}
              {os.observacoes && (
                <div className="observacao-section">
                  <strong>Observações:</strong>
                  <p>{os.observacoes}</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="preview-os-actions">
          <button className="btn-secondary" onClick={handleClose} disabled={loading}>
            FECHAR
          </button>
          {(os.pdf_url || pdfGerado) ? (
            <button
              type="button"
              onClick={handleVerPDF}
              disabled={loading || abrindoPdf}
              className="btn-secondary"
              style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
            >
              <FiExternalLink /> VER PDF
            </button>
          ) : null}
          <button 
            className="btn-secondary" 
            onClick={handleGerarPDF} 
            disabled={loading}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <FiDownload /> {loading ? 'Gerando...' : os.pdf_url ? 'REGENERAR PDF' : 'GERAR PDF'}
          </button>
          {origemItens === 'os' && (
            <button className="btn-primary" onClick={handleSalvar} disabled={loading}>
              <FiSave /> {loading ? 'Salvando...' : 'SALVAR ALTERAÇÕES'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default OSDetalhesForm;
