import { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, clearAuthStorage, getStoredToken, getStoredUser, setAuthStorage } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiRequest('/api/auth/me')
      .then((freshUser) => {
        setUser(freshUser);
        setAuthStorage(token, freshUser);
      })
      .catch(() => {
        clearAuthStorage();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      public: true,
      body: JSON.stringify({ email, password }),
    });
    setAuthStorage(res.access_token, res.user);
    setUser(res.user);
    return res.user;
  }

  function logout() {
    clearAuthStorage();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
