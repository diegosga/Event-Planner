import {createContext, useContext, useState, useEffect} from 'react';
import { useNavigate } from 'react-router-dom';
import jwtDecode from 'jwt-decode';

const apiUrl = "http://localhost:3000";
const AuthContext = createContext({});
const navigate = useNavigate();
export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState();

    const logar = async (email, senha) => {
        try {
            
        
            const response = await fetch(`${apiUrl}/auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, senha }),
            });
        if (!response.ok) {
            throw new Error("Credenciais inválidas");
        }
        const token = await response.data;
        localStorage.setItem("token", token);
        } catch (error) {
            console.error("Não foi possível logar")
        }
}
        

    useEffect(() => {
        const pegarToken = async()=> {
            const token = localStorage.getItem('token');
            if (token) {
                const decodedToken = jwtDecode(token);
                setUser(decodedToken);
            }else{
                navigate('/login');
            }
    }
    pegarToken();
    }, [navigate]);

    return (
        <AuthContext.Provider value={{ user}}>
            {children}
        </AuthContext.Provider>
    );
}
