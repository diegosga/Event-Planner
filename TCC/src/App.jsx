import { Routes, Route } from 'react-router-dom'

import { RoutesEventos } from './routes/RoutesEventos'
import {useState, useEffect} from 'react'
import {jwtDecode} from 'jwt-decode'

function App() {
  return (
  <RoutesEventos />
  )
}

export default App
