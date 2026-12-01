import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/layout/Layout.jsx'
import AttackTracker from './pages/AttackTracker/index.jsx'
import LogMonitor from './pages/LogMonitor/index.jsx'
import VictimConfig from './pages/VictimConfig/index.jsx'
import DatasetMapper from './pages/DatasetMapper/index.jsx'

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Navigate to="/tracker" replace />} />
        <Route path="/tracker" element={<AttackTracker />} />
        <Route path="/logs" element={<LogMonitor />} />
        <Route path="/dataset" element={<DatasetMapper />} />
        <Route path="/targets" element={<VictimConfig />} />
      </Routes>
    </Layout>
  )
}
