import React from 'react'
import { roundCm } from '../constants/layout.js'

export function TabDialog({ tabDialog, setTabDialog, currentTabStops, setParagraphTabStops }) {
  if (!tabDialog.open) return null

  return (
    <div className="modal-overlay" onClick={() => setTabDialog({ open: false, index: -1, positionCm: 0, leader: 'none' })}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ width: '360px' }}>
        <h3 className="modal-title">Tab Stops</h3>
        <label style={{ display: 'block', fontSize: '14px', marginBottom: '6px', color: '#374151' }}>Tab stop position (cm)</label>
        <input
          type="number"
          step="0.01"
          value={Number.isFinite(tabDialog.positionCm) ? tabDialog.positionCm.toFixed(2) : '0.00'}
          onChange={(e) => setTabDialog(prev => ({ ...prev, positionCm: roundCm(parseFloat(e.target.value || '0')) }))}
          style={{ width: '100%', height: '36px', marginBottom: '12px', border: '1px solid #d1d5db', borderRadius: '6px', padding: '0 10px', fontSize: '14px' }}
        />
        <div style={{ fontSize: '14px', marginBottom: '8px', color: '#374151' }}>Leader</div>
        <div style={{ display: 'grid', gap: '8px', marginBottom: '14px' }}>
          {[['none', '1 None'], ['dot', '2 ......'], ['dash', '3 -------'], ['underline', '4 ___']].map(([val, label]) => (
            <label key={val} style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', color: '#374151' }}>
              <input type="radio" name="leader" checked={tabDialog.leader === val} onChange={() => setTabDialog(prev => ({ ...prev, leader: val }))} style={{ width: '16px', height: '16px' }} />
              <span>{label}</span>
            </label>
          ))}
        </div>
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          <button className="btn-dialog-action primary" onClick={() => {
            const next = [...currentTabStops]
            if (!next[tabDialog.index]) return
            next[tabDialog.index] = { positionCm: roundCm(Math.max(0, tabDialog.positionCm)), leader: tabDialog.leader || 'none' }
            setParagraphTabStops(next)
            setTabDialog({ open: false, index: -1, positionCm: 0, leader: 'none' })
          }}>Set</button>
          <button className="btn-dialog-action danger" onClick={() => {
            const next = [...currentTabStops]
            next.splice(tabDialog.index, 1)
            setParagraphTabStops(next)
            setTabDialog({ open: false, index: -1, positionCm: 0, leader: 'none' })
          }}>Delete</button>
        </div>
      </div>
    </div>
  )
}
