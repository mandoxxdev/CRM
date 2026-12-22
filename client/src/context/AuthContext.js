import React, { createContext, useState, useContext, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import api from '../services/api';
import { invalidatePermissionsCache, onPermissoesGravadas, seedPermissionsFromAuthUser } from '../services/permissionsCache';
import { mergeUserPermissions } from '../utils/systemPermissions';
import { disconnectChatSocket } from '../services/chatSocket';
// Etapa 379 (RN-379.08): sair apaga os rascunhos do pedido de compra guardados neste navegador.
import { apagarTodosOsRascunhos } from '../components/compras/rascunhoDoPedido';

const AuthContext = createContext();

// Sem AuthProvider devolve null em vez de lancar (telas que tambem rodam fora do provider, como o rascunho do pedido de compra).
export const useAuthOpcional = () => useContext(AuthContext) || null;

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider');
  }
  return context;
};

async function refreshUserFromServer(token, currentUser) {
  const response = await api.get('/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const freshUser = mergeUserPermissions(currentUser, response.data?.user || {});
  localStorage.setItem('user', JSON.stringify(freshUser));
  return freshUser;
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const userRef = useRef(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Etapa 128 (RN-22..RN-24, D (127) r2): quando a busca de /usuarios/:id/grupos do PROPRIO usuario grava o cache, o usuario do
  // contexto passa a ter as permissoes dela (o mesmo merge de getEffectiveUser). Sem isso, quem perdeu o perfil via os botoes
  // sumirem com o cache e voltarem quando ele vencia (5 min), porque getEffectiveUser caia no usuario velho do contexto. Sem
  // mudanca nas cinco chaves de permissao, o objeto fica o mesmo (sem render, sem localStorage); depois do logout (prev null) ou
  // para outro id, nada muda.
  // Fase 5 (r2): o localStorage NAO e escrito dentro do updater — o updater roda no render, depois de um refreshUser/logout do mesmo
  // lote, e gravava por cima o valor velho (ou recriava o `user` depois do logout). O updater so marca; o efeito abaixo grava o
  // usuario que de fato ficou no contexto (nada, se ficou null).
  const persistirDoOuvinteRef = useRef(false);
  useEffect(() => onPermissoesGravadas((userId, data) => {
    const usuario = data?.usuario;
    if (!usuario) return;
    setUser((prev) => {
      if (!prev || String(prev.id) !== String(userId)) return prev;
      const atual = mergeUserPermissions(prev, {});
      const novo = mergeUserPermissions(prev, usuario);
      const igual = ['role', 'is_superadmin', 'perfil_almoxarifado', 'perfil_frota'].every((k) => atual[k] === novo[k])
        && JSON.stringify(atual.admin_modulos) === JSON.stringify(novo.admin_modulos);
      if (igual) return prev;
      persistirDoOuvinteRef.current = true;
      return novo;
    });
  }), []);
  useEffect(() => {
    if (!persistirDoOuvinteRef.current) return;
    persistirDoOuvinteRef.current = false;
    if (user) localStorage.setItem('user', JSON.stringify(user));
  }, [user]);

  const applyFreshUser = useCallback((freshUser) => {
    if (!freshUser) return;
    const normalized = mergeUserPermissions(freshUser, {});
    setUser(normalized);
    localStorage.setItem('user', JSON.stringify(normalized));
    invalidatePermissionsCache(normalized.id);
    seedPermissionsFromAuthUser(normalized);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) return null;
    try {
      const currentUser = userRef.current || JSON.parse(localStorage.getItem('user') || '{}');
      const freshUser = await refreshUserFromServer(token, currentUser);
      setUser(freshUser);
      // Etapa 127 (C264, Fase 2 C1): o cache de permissoes (5 min) e o usuario efetivo de getEffectiveUser — sem regrava-lo, o perfil
      // velho do cache venceria o fresco (quem perdeu continuava gravando; quem ganhou tinha o perfil apagado). O mesmo do login e do
      // applyFreshUser.
      invalidatePermissionsCache(freshUser?.id);
      seedPermissionsFromAuthUser(freshUser);
      return freshUser;
    } catch (error) {
      console.warn('Não foi possível atualizar permissões do usuário:', error);
      return null;
    }
  }, []);

  useEffect(() => {
    const initializeAuth = async () => {
      try {
        const token = localStorage.getItem('token');
        const userData = localStorage.getItem('user');

        if (token && userData) {
          try {
            const parsedUser = JSON.parse(userData);
            axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
            try {
              const freshUser = await refreshUserFromServer(token, parsedUser);
              setUser(freshUser);
              seedPermissionsFromAuthUser(freshUser);
            } catch (refreshError) {
              console.warn('Não foi possível atualizar permissões do usuário:', refreshError);
              setUser(mergeUserPermissions(parsedUser, {}));
            }
          } catch (error) {
            console.error('Erro ao parsear userData:', error);
            localStorage.removeItem('token');
            localStorage.removeItem('user');
          }
        }
      } catch (error) {
        console.error('Erro ao inicializar autenticação:', error);
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  const login = async (email, senha) => {
    try {
      const response = await api.post('/auth/login', { email, senha });
      const { token, user: loggedUser } = response.data;

      localStorage.setItem('token', token);
      sessionStorage.setItem('token', token);
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;

      let finalUser = mergeUserPermissions(loggedUser, {});
      try {
        finalUser = await refreshUserFromServer(token, finalUser);
      } catch (refreshError) {
        console.warn('Login OK, mas não foi possível atualizar perfil completo:', refreshError);
      }

      localStorage.setItem('user', JSON.stringify(finalUser));
      setUser(finalUser);
      invalidatePermissionsCache(finalUser?.id);
      seedPermissionsFromAuthUser(finalUser);

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.error || 'Erro ao fazer login'
      };
    }
  };

  const logout = () => {
    if (user?.id) {
      invalidatePermissionsCache(user.id);
    }
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    sessionStorage.removeItem('token');
    delete axios.defaults.headers.common['Authorization'];
    // Etapa 132 (C271, Fase 2 I2): o logout nao recarrega a pagina — o socket do chat de quem saiu nao fica na aba.
    disconnectChatSocket();
    // Etapa 379 (RN-379.08, B1908): o pedido em preenchimento nao fica para quem usar a maquina depois. Antes do setUser(null): o
    // formulario desmonta depois, e o timer dele e cancelado na desmontagem (nao regrava).
    apagarTodosOsRascunhos();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading, applyFreshUser, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};
