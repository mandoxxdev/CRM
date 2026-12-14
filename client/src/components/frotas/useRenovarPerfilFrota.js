import { useEffect, useRef } from 'react';
import { EVENTO_PERFIL_FROTA } from '../../utils/perfilFrotaDoServidor';

/**
 * Etapa 356 (C22, RN-356.06): o menu do Frota sai do perfil do usuario que a tela tem; o servidor aplica o perfil novo no pedido
 * seguinte. A cada resposta do Frota (evento do interceptor), se o perfil do servidor difere de `perfilAtual`, renova o usuario
 * (`refreshUser`) — UMA vez por perfil divergente: se o usuario renovado ainda divergir, nao entra em laco. Igual de novo zera a marca.
 * Antes so o Painel e o portal faziam isso (Fase5-2, `1b5d087d`); nas outras telas o menu velho ficava ate recarregar a pagina.
 */
export default function useRenovarPerfilFrota(perfilAtual, refreshUser) {
  const atualRef = useRef(perfilAtual);
  atualRef.current = perfilAtual;
  const refreshRef = useRef(refreshUser);
  refreshRef.current = refreshUser;
  const pedidoRef = useRef(null);
  useEffect(() => {
    const ouvir = (e) => {
      const doServidor = e?.detail;
      if (!doServidor) return;
      if (doServidor === atualRef.current) { pedidoRef.current = null; return; }
      if (pedidoRef.current === doServidor || typeof refreshRef.current !== 'function') return;
      pedidoRef.current = doServidor;
      refreshRef.current();
    };
    window.addEventListener(EVENTO_PERFIL_FROTA, ouvir);
    return () => window.removeEventListener(EVENTO_PERFIL_FROTA, ouvir);
  }, []);
}
