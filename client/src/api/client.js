import axios from "axios";

export const api = axios.create({
  baseURL: "/api/v1",
  withCredentials: true
});

let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status !== 401 || original._retry || original.url?.endsWith("/auth/refresh")) {
      return Promise.reject(error);
    }
    original._retry = true;
    refreshPromise ||= api.post("/auth/refresh").finally(() => { refreshPromise = null; });
    try {
      const response = await refreshPromise;
      api.defaults.headers.Authorization = `Bearer ${response.data.data.accessToken}`;
      original.headers = original.headers || {};
      original.headers.Authorization = `Bearer ${response.data.data.accessToken}`;
      return api(original);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  }
);
