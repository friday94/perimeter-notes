import React from 'react'
import ReactDOM from 'react-dom/client'
import { ensureRendererApi } from './api/ensureApi'
import App from './App'
import './styles.css'

ensureRendererApi()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)