import { useEffect, useState } from 'react';
import api from '../../services/api';

// Etapa 343 (B1724): os tipos de movimentação em que a escolha da lista de motivos é obrigatória (configurados em Configurações → Motivos
// de Movimentação, Etapa 342). Lidos uma vez a cada abertura da janela de movimentação. Falha ABERTA: rede, recusa ou formato inesperado →
// nenhum tipo marcado, e a tela fica como antes — quem decide continua sendo o servidor (RN-342.02/.03).
export const URL_TIPOS_OBRIGATORIOS = '/almoxarifado/motivos-movimentacao/obrigatorios';

// As mesmas literais do servidor (`MSG_OBRIGATORIO` em services/almoxarifado/motivoMovimentacao.js): a tela avisa antes com o texto que o
// servidor daria.
export const mensagemMotivoObrigatorio = {
  exige: (tipo) => `Movimentação do tipo ${tipo} exige escolher o motivo da lista de motivos cadastrados`,
  semMotivo: (tipo) => `Movimentação do tipo ${tipo} exige escolher o motivo da lista, mas não há motivo ativo para este tipo — `
    + 'cadastre um em Configurações → Motivos de Movimentação',
};

export function useTiposObrigatorios(aberto) {
  const [tipos, setTipos] = useState([]);
  useEffect(() => {
    if (!aberto) return undefined;
    let cancelado = false;
    // `Promise.resolve().then(...)`: um mock de teste que não devolve promessa não derruba a tela.
    Promise.resolve()
      .then(() => api.get(URL_TIPOS_OBRIGATORIOS))
      .then((res) => {
        if (cancelado) return;
        const lista = res?.data?.tipos;
        setTipos(Array.isArray(lista) ? lista.filter((t) => typeof t === 'string') : []);
      })
      .catch(() => { if (!cancelado) setTipos([]); });
    return () => { cancelado = true; };
  }, [aberto]);
  return tipos;
}
