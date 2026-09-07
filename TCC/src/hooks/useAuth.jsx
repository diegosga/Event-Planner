import {createContext, useState, useEffect} from 'react';
import { useNavigate } from 'react-router-dom';
import {jwtDecode} from 'jwt-decode';

export const AuthContext = createContext({});

export function AuthProvider ({ children }) {
    const [token, setToken] = useState();
    const [role, setRole] = useState();
    const [loading, setLoad] = useState(true);
    useEffect(() => {
        const pegarToken = async()=> {
            const token = localStorage.getItem('token');
            if (token) {
                const decodedToken = jwtDecode(token);

                setToken(token);
                setLoad(false);
                setRole(decodedToken.cargo);
            }
    }
    pegarToken();
    }, [token, role, loading]);

    return (
        <AuthContext.Provider value={{token, setToken,role, setRole, loading, setLoad}}>
            {children}
        </AuthContext.Provider>
    );
}
