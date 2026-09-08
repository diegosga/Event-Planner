import {createContext, useState, useEffect} from 'react';
import { useNavigate } from 'react-router-dom';
import {jwtDecode} from 'jwt-decode';

export const AuthContext = createContext({});

export function AuthProvider ({ children }) {
    const [token, setToken] = useState();
    const [role, setRole] = useState();
    const [loading, setLoad] = useState(true);
    const [decoded, setDecoded] = useState();
    const logout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setRole(null);
    setDecoded(null);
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
    }, [token]);

    return (
        <AuthContext.Provider value={{token, setToken,role, setRole, 
        loading, setLoad, decoded, setDecoded, logout}}>
            {!loading&&children}
        </AuthContext.Provider>
    );
}
