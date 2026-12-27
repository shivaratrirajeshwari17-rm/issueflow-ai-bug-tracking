import { createContext, useContext, useState } from "react";
import { api } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);

  async function login(email, password) {
    const response = await api.post("/auth/login", { email, password });
    setUser(response.data.data.user);
    setAccessToken(response.data.data.accessToken);
    api.defaults.headers.Authorization = `Bearer ${response.data.data.accessToken}`;
  }

  async function register(name, email, password) {
    const response = await api.post("/auth/register", { name, email, password });
    setUser(response.data.data.user);
    setAccessToken(response.data.data.accessToken);
    api.defaults.headers.Authorization = `Bearer ${response.data.data.accessToken}`;
  }

  async function logout() {
    await api.post("/auth/logout");
    setUser(null);
    setAccessToken(null);
    delete api.defaults.headers.Authorization;
  }

  return (
    <AuthContext.Provider value={{ user, accessToken, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
