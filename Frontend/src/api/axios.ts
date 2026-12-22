import axios from "axios";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || (import.meta.env.PROD
    ? ""
    : `${window.location.protocol}//${window.location.hostname}:3000`);

const api = axios.create({ baseURL: apiBaseUrl, withCredentials: true });

api.interceptors.request.use(config => {
    if (!(config.data instanceof FormData) && !config.headers["Content-Type"]) {
        config.headers["Content-Type"] = "application/json";
    }
    return config;
});

api.interceptors.response.use(response => response, error => {
    const url = String(error.config?.url || '');
    if (error.response?.status === 401 && !/\/auth\/(login|session|register|logout|accept-staff-invite)/.test(url)) {
        window.dispatchEvent(new Event("auth:expired"));
    }
    return Promise.reject(error);
});

export default api;
