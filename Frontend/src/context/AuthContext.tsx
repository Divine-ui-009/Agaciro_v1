import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "../api/axios";

export interface User {
    id: string;
    name: string;
    email: string;
    phone?: string;
    role: "admin" | "customer";
    isSuperAdmin?: boolean;
    staffStatus?: "none" | "invited" | "active" | "revoked";
    profileImage?: string;
}

interface AuthContextType {
    user: User | null;
    authReady: boolean;
    login: (email: string, password: string) => Promise<User>;
    register: (name: string, email: string, phone: string, password: string) => Promise<void>;
    acceptStaffInvite: (token: string, currentPassword: string, newPassword: string) => Promise<User>;
    logout: () => Promise<void>;
    updateUser: (patch: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [expiresAt, setExpiresAt] = useState<number | null>(null);
    const [authReady, setAuthReady] = useState(false);

    const clearSession = useCallback(() => {
        setUser(null);
        setExpiresAt(null);
    }, []);

    const logout = useCallback(async () => {
        await api.post('/api/auth/logout');
        clearSession();
    }, [clearSession]);

    const setSession = useCallback((nextUser: User, nextExpiresAt: number) => {
        setUser(nextUser);
        setExpiresAt(nextExpiresAt);
        setAuthReady(true);
    }, []);

    useEffect(() => {
        let active = true;
        // Remove bearer credentials left by the previous browser-storage session flow.
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        const restore = async () => {
            try {
                const response = await api.get('/api/auth/session');
                if (active) setSession(response.data.user, response.data.expiresAt);
            } catch {
                if (active) clearSession();
            } finally {
                if (active) setAuthReady(true);
            }
        };
        const onExpired = () => clearSession();
        window.addEventListener('auth:expired', onExpired);
        void restore();
        return () => {
            active = false;
            window.removeEventListener('auth:expired', onExpired);
        };
    }, [clearSession, setSession]);

    useEffect(() => {
        if (!user || !expiresAt) return;
        const delay = expiresAt - Date.now();
        if (delay <= 0) { clearSession(); return; }
        const timer = window.setTimeout(clearSession, delay);
        return () => window.clearTimeout(timer);
    }, [user, expiresAt, clearSession]);

    const login = async (email: string, password: string) => {
        const response = await api.post('/api/auth/login', { email, password });
        setSession(response.data.user, response.data.expiresAt);
        return response.data.user as User;
    };

    const register = async (name: string, email: string, phone: string, password: string) => {
        await api.post('/api/auth/register', { userName: name, email, phone, password });
    };

    const acceptStaffInvite = async (token: string, currentPassword: string, newPassword: string) => {
        const response = await api.post('/api/auth/accept-staff-invite', { token, currentPassword, newPassword });
        setSession(response.data.user, response.data.expiresAt);
        return response.data.user as User;
    };

    const updateUser = (patch: Partial<User>) => {
        setUser(current => current ? { ...current, ...patch } : current);
    };

    return <AuthContext.Provider value={{ user, authReady, login, register, acceptStaffInvite, logout, updateUser }}>{children}</AuthContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
    return ctx;
};
