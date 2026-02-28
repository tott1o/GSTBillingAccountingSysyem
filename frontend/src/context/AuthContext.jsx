import { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [token, setToken] = useState(localStorage.getItem('token'));
    const [company, setCompany] = useState(() => {
        const c = localStorage.getItem('company');
        return c ? JSON.parse(c) : null;
    });
    const [user, setUser] = useState(() => {
        const u = localStorage.getItem('user');
        return u ? JSON.parse(u) : null;
    });

    const login = (tokenVal, companyVal, userData) => {
        localStorage.setItem('token', tokenVal);
        localStorage.setItem('company', JSON.stringify(companyVal));
        localStorage.setItem('user', JSON.stringify(userData));
        setToken(tokenVal);
        setCompany(companyVal);
        setUser(userData);
    };

    const logout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('company');
        localStorage.removeItem('user');
        setToken(null);
        setCompany(null);
        setUser(null);
    };

    const isAuthenticated = !!token;

    return (
        <AuthContext.Provider value={{ token, company, user, isAuthenticated, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
