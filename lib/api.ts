import axios, { type InternalAxiosRequestConfig } from 'axios';
import { getApiBase } from '@/lib/settings';
import { clearSession } from '@/lib/session';

const api = axios.create({
  baseURL: getApiBase(),
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  
  // Explicitly let browser set Content-Type for FormData (important for boundary)
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  }
  
  return config;
});

// Gangguan sesaat (koneksi putus, server sibuk/kehabisan batas proses hosting)
// dicoba ulang SEKALI, hanya untuk GET agar tidak ada data yang tersimpan ganda.
const RETRY_STATUSES = [502, 503, 504, 508];
const RETRY_DELAY_MS = 800;

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

function shouldRetry(error: { code?: string; response?: { status: number }; config?: RetriableConfig }): boolean {
  const config = error.config;
  if (!config || config._retried || (config.method ?? 'get').toLowerCase() !== 'get') return false;
  if (error.code === 'ERR_CANCELED' || config.signal?.aborted) return false;
  return error.response ? RETRY_STATUSES.includes(error.response.status) : true;
}

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (shouldRetry(error)) {
      const config = error.config as RetriableConfig;
      config._retried = true;
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      if (!config.signal?.aborted) return api(config);
    }

    if (error.response?.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('auth_token');
        clearSession();
        // Avoid redirecting to login if we are already there or checking /me
        if (!window.location.pathname.includes('/login') && !error.config.url?.includes('/me')) {
            window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
