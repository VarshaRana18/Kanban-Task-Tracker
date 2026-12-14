import axios from 'axios';

let accessToken = null;
let onTokenRefreshedCallback = null;
let onAuthFailureCallback = null;
let refreshPromise = null;

export const setAccessToken = (token) => {
  accessToken = token || null;
};

export const getAccessToken = () => accessToken;

export const registerAuthHandlers = ({ onTokenRefreshed, onAuthFailure }) => {
  onTokenRefreshedCallback = onTokenRefreshed || null;
  onAuthFailureCallback = onAuthFailure || null;
};

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosClient.interceptors.request.use(
  (config) => {
    if (accessToken) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

const AUTH_SKIP_REFRESH_PATHS = ['/api/auth/refresh', '/api/auth/login', '/api/auth/register'];

axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const requestUrl = originalRequest?.url || '';

    const shouldSkipRefresh = AUTH_SKIP_REFRESH_PATHS.some((path) => requestUrl.includes(path));

    if (status === 401 && originalRequest && !originalRequest._retry && !shouldSkipRefresh) {
      originalRequest._retry = true;

      try {
        if (!refreshPromise) {
          refreshPromise = axiosClient
            .post('/api/auth/refresh')
            .then((res) => {
              const newAccessToken = res.data?.accessToken;
              if (!newAccessToken) {
                throw new Error('Refresh response did not include an accessToken');
              }
              setAccessToken(newAccessToken);
              if (onTokenRefreshedCallback) {
                onTokenRefreshedCallback(res.data);
              }
              return newAccessToken;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }

        const newToken = await refreshPromise;
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return axiosClient(originalRequest);
      } catch (refreshError) {
        setAccessToken(null);
        if (onAuthFailureCallback) {
          onAuthFailureCallback();
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default axiosClient;
