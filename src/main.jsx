import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { useStore, LS_STATE, LS_CRASH } from './store.js'
import './styles.css'

/**
 * Catches drawing errors so one bad change can't take the whole app down.
 * First it quietly steps back one change and carries on. Only if errors keep coming
 * (several within a few seconds) does it show the recovery screen.
 */
class Boundary extends React.Component {
  state = { err: null }
  recent = []
  static getDerivedStateFromError(err) { return { err } }
  componentDidCatch(err) {
    console.error('Kitchen Designer recovered from an error:', err)
    const now = Date.now()
    this.recent = this.recent.filter((t) => now - t < 5000)
    this.recent.push(now)
    if (this.recent.length <= 3) this.undoAndContinue(true)
  }
  undoAndContinue(auto) {
    try {
      const st = useStore.getState()
      st.recover()
      if (auto) st.notify('Something went wrong, so the last change was undone. You can keep working.', 'warn')
    } catch (e) { console.error(e) }
    this.setState({ err: null })
  }
  reloadSaved() {
    try {
      const cur = localStorage.getItem(LS_STATE)
      if (cur) localStorage.setItem(LS_CRASH, cur) // keep a copy, just in case
    } catch (e) { console.warn(e) }
    localStorage.removeItem(LS_STATE)
    location.reload()
  }
  render() {
    if (!this.state.err) return this.props.children
    return (
      <div style={{ padding: 32, fontFamily: 'system-ui', maxWidth: 900 }}>
        <h2>Something went wrong</h2>
        <p>Your saved designs are safe. Try undoing the last change first; that keeps everything else you've done.</p>
        <p style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => { this.recent = []; this.undoAndContinue(false) }}>Undo the last change and continue</button>
          <button onClick={() => this.reloadSaved()}>Reload with the last saved design</button>
        </p>
        <details><summary>Error details</summary>
          <pre style={{ whiteSpace: 'pre-wrap', color: '#a33' }}>{String(this.state.err?.stack || this.state.err)}</pre>
        </details>
      </div>
    )
  }
}

createRoot(document.getElementById('root')).render(<Boundary><App /></Boundary>)
