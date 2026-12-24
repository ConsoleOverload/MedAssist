import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/endpoints.js';
import { setSessionExpiredHandler, tokenStore } from '../api/client.js';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(tokenStore.get()));
  const [connectionError, setConnectionError] = useState(null);
  const [hasExpired, setHasExpired] = useState(false);

  const restore = useCallback(async () => {
    setConnectionError(null);
    setLoading(true);
    try {
      setUser(await authApi.getMe());
    } catch (error) {
      // A server or network problem is not a reason to sign someone out.
      if (error.status !== 401) setConnectionError(error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    localStorage.removeItem('medassist_user'); // earlier versions kept patient details here
    // The user is kept, so their page stays mounted under a dialog that asks for the password.
    setSessionExpiredHandler(() => setHasExpired(true));
    if (tokenStore.get()) restore();
  }, [restore]);

  const signIn = useCallback(({ user: account, accessToken }) => {
    tokenStore.set(accessToken);
    setHasExpired(false);
    setConnectionError(null);
    setUser(account);
    return account;
  }, []);

  const login = useCallback(
    async (email, password) => signIn(await authApi.login({ email, password })),
    [signIn]
  );
  const register = useCallback(async (details) => signIn(await authApi.register(details)), [signIn]);

  /** The server signs out every other device and gives this one a new token. */
  const changePassword = useCallback(async (passwords) => {
    tokenStore.set((await authApi.changePassword(passwords)).accessToken);
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout().catch(() => {}); // sign out here even if the server is unreachable
    tokenStore.clear();
    setHasExpired(false);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, connectionError, hasExpired, retry: restore, login, register, changePassword, logout }),
    [user, loading, connectionError, hasExpired, restore, login, register, changePassword, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
