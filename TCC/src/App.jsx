import { useState } from 'react'
import { CriarEvento } from './Pages/CriarEvento'

function App() {
  const [count, setCount] = useState(0)

  return (
    <>
      <CriarEvento />
    </>
  )
}

export default App
