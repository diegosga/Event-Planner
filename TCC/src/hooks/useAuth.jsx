import {createContext, useState, useEffect, useRef} from 'react';
import { useNavigate } from 'react-router-dom';
import {jwtDecode} from 'jwt-decode';

export const AuthContext = createContext({});

export function AuthProvider ({ children }) {
    const [token, setToken] = useState();
    const [role, setRole] = useState();
    const [loading, setLoad] = useState(true);
    const [decoded, setDecoded] = useState();
    const expiracaoTimeoutRef = useRef(null);

    const logout = () => {
    if (expiracaoTimeoutRef.current) {
      clearTimeout(expiracaoTimeoutRef.current);
      expiracaoTimeoutRef.current = null;
    }
    localStorage.removeItem('token');
    setToken(null);
    setRole(null);
    setDecoded(null);
  };

    const agendarExpiracao = (decodedToken) => {
    if (expiracaoTimeoutRef.current) {
      clearTimeout(expiracaoTimeoutRef.current);
      expiracaoTimeoutRef.current = null;
    }
    if (!decodedToken.exp) return;
    const restanteMs = decodedToken.exp * 1000 - Date.now();
    if (restanteMs <= 0) return;
    expiracaoTimeoutRef.current = setTimeout(logout, restanteMs);
  };

    const pegarToken = () => {
    const rawToken = localStorage.getItem('token');

    if (!rawToken || rawToken === 'undefined' || rawToken === 'null') {
      logout();
      setLoad(false);
      return;
    }
    try {
      const decodedToken = jwtDecode(rawToken);
      const agoraEmSegundos = Date.now() / 1000;
      if (decodedToken.exp && decodedToken.exp < agoraEmSegundos) {
        logout();
      } else {
        setToken(rawToken);
        setRole(decodedToken.cargo);
        setDecoded(decodedToken);
        agendarExpiracao(decodedToken);
      }
    } catch (error) {
      console.error("Token inválido no localStorage:", error);
      logout();
    }
    finally{
        setLoad(false)
    }
}

    useEffect(() => {


    pegarToken();
    return () => {
      if (expiracaoTimeoutRef.current) clearTimeout(expiracaoTimeoutRef.current);
    };
    }, [token]);

    return (
        <AuthContext.Provider value={{token, setToken,role, setRole, 
        loading, setLoad, decoded, setDecoded, logout}}>
            {!loading&&children}
        </AuthContext.Provider>
    );
}
