import React from 'react'

export function ZoomBar({ zoomLevel, setZoomLevel }) {
  return (
    <div className="zoom-bar-container" style={{ position: 'fixed', right: '32px', bottom: '32px', backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '30px', padding: '8px 24px', display: 'flex', alignItems: 'center', gap: '18px', boxShadow: '0 6px 12px -2px rgba(0, 0, 0, 0.15)', zIndex: 1050, fontFamily: 'var(--font-sans), sans-serif', userSelect: 'none' }}>
      <button onClick={() => setZoomLevel(prev => Math.max(50, prev - 10))} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '26px', fontWeight: 'bold', color: '#4b5563', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px' }} title="Zoom out">−</button>
      <input type="range" min="50" max="200" step="10" value={zoomLevel} onChange={(e) => setZoomLevel(Number(e.target.value))} style={{ width: '150px', cursor: 'pointer' }} />
      <button onClick={() => setZoomLevel(prev => Math.min(200, prev + 10))} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '26px', fontWeight: 'bold', color: '#4b5563', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px' }} title="Zoom in">+</button>
      <span style={{ fontSize: '18px', fontWeight: '600', color: '#374151', minWidth: '55px', textAlign: 'right', cursor: 'pointer' }} onClick={() => setZoomLevel(100)} title="Reset to 100%">{zoomLevel}%</span>
    </div>
  )
}
