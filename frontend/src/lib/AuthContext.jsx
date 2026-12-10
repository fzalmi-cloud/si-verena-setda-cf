import React, { createContext, useState, useContext, useEffect } from 'react';
import { api } from '@/api/client';
import { getDefaultPermissions, ROLE_BIRO_ACCESS } from '@/lib/roleAccess';

const AuthContext = createContext({
  user: null,
  access: null,
  hasPermission: () => false,
  refreshAccess: async () => null,
  isAuthenticated: false,
  isLoadingAuth: true,
  isLoadingPublicSettings: false,
  authError: null,
  login: async () => {},
  register: async () => {},
  logout: () => {},
  checkAuth: async () => {},
  updateUser: () => {},
  navigateToLogin: () => {},
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [access, setAccess] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [authError, setAuthError] = useState(null);

  const fallbackAccess = (userData) => {
    const staticBiros = ROLE_BIRO_ACCESS[userData?.role];
    return {
      role: userData?.role || '',
      permissions: getDefaultPermissions(userData?.role),
      all_biro: !Array.isArray(staticBiros),
      allowed_biros: Array.isArray(staticBiros) ? staticBiros : [],
      source: 'fallback',
    };
  };

  const loadAccess = async (userData) => {
    try {
      const profile = await api.getAccessProfile();
      setAccess(profile);
      return profile;
    } catch {
      const profile = fallbackAccess(userData);
      setAccess(profile);
      return profile;
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      setIsLoadingAuth(false);
      return;
    }

    api.me()
      .then(async userData => {
        setUser(userData);
        await loadAccess(userData);
        setIsAuthenticated(true);
      })
      .catch(() => {
        localStorage.removeItem('auth_token');
      })
      .finally(() => {
        setIsLoadingAuth(false);
      });
  }, []);

  const login = async (email, password) => {
    const { token, user: userData } = await api.login(email, password);
    api.setToken(token);
    setUser(userData);
    await loadAccess(userData);
    setIsAuthenticated(true);
    return userData;
  };

  const register = async (data) => {
    return api.register(data);
  };

  const logout = () => {
    api.setToken(null);
    setUser(null);
    setAccess(null);
    setIsAuthenticated(false);
    window.location.href = '/login';
  };

  const updateUser = (userData) => {
    setUser(prev => ({ ...prev, ...userData }));
  };

  const value = {
    user,
    access,
    hasPermission: (permission) => (access?.permissions || []).includes(permission),
    refreshAccess: () => loadAccess(user),
    isAuthenticated,
    isLoadingAuth,
    isLoadingPublicSettings: false,
    authError,
    login,
    register,
    logout,
    updateUser,
    navigateToLogin: () => { window.location.href = '/login'; },
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

export default AuthContext;
