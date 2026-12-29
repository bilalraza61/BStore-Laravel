import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/inter'
import './index.css'
import { App } from './App'
import { requestProductEarly } from './features/products/api'
import { readPageData, setPageData } from './lib/page-data'
import { loadPageCode, productSlug } from './pages'

const root = document.getElementById('root')!
const path = window.location.pathname
const app = (
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
)

const pageData = readPageData()
const pageCode = loadPageCode(path).catch(() => undefined)

if (pageData && root.hasChildNodes()) {
  // The HTML already shows this page: take it over once its code is here.
  setPageData(pageData)
  void pageCode.then(() => hydrateRoot(root, app))
} else {
  const slug = productSlug(path)
  // A visit that starts on a product page asks for its code and its data at the same time.
  if (slug) requestProductEarly(decodeURIComponent(slug))
  createRoot(root).render(app)
}
