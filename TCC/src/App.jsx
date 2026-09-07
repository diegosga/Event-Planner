import { Routes, Route } from 'react-router-dom'

import { RoutesEventos } from './routes/RoutesEventos'
import {useState, useEffect} from 'react'
import {jwtDecode} from 'jwt-decode'
import { AuthProvider } from '#hooks/useAuth.jsx'

function App() {
  return (
    <AuthProvider>
    <RoutesEventos />
</AuthProvider>
  )
}

export default App
