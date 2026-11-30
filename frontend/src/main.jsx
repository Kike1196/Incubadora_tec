import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import './shared/design/tokens.css'
import './shared/design/brand.css'
import './shared/design/navigation.css'
import './shared/design/layout.css'
import './shared/design/public.css'
import './shared/design/design-refresh.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
