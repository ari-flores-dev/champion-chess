import { useState } from 'react'
import Analysis from './Analysis'
import Lessons from './Lessons'

const TABS = { analysis: 'Analysis', lessons: 'Lessons' } as const
type Tab = keyof typeof TABS

export default function App() {
  const [tab, setTab] = useState<Tab>(() => (location.hash === '#lessons' ? 'lessons' : 'analysis'))
  const open = (t: Tab) => {
    setTab(t)
    history.replaceState(null, '', `#${t}`)
  }
  return (
    <div className="app">
      <header>
        <h1>Champion Chess</h1>
        <nav>
          {(Object.keys(TABS) as Tab[]).map((t) => (
            <button key={t} className={tab === t ? 'tab active' : 'tab'} aria-current={tab === t ? 'page' : undefined} onClick={() => open(t)}>
              {TABS[t]}
            </button>
          ))}
        </nav>
      </header>
      {tab === 'analysis' ? <Analysis /> : <Lessons />}
    </div>
  )
}
