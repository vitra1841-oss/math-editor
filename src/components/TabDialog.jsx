import React from 'react'
import { roundCm } from '../constants/layout.js'

export function TabDialog({ tabDialog, setTabDialog, currentTabStops, setParagraphTabStops }) {
  if (!tabDialog.open) return null

  return (
    <div className="modal-overlay" onClick={() => setTabDialog(prev => ({ ...prev, open: false }))}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <h3 className="modal-title">Edit Tab Stop</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
            <span style={{ width: '80px', color: '#4b5563' }}>Position (cm)</span>
            <input
              type="number"
              step="0.1"
              min={0}
              value={tabDialog.positionCm}
              onChange={(e) => setTabDialog(prev => ({ ...prev, positionCm: parseFloat(e.target.value) || 0 }))}
              className="input-font-name"
              style={{ width: '90px', height: '32px', boxSizing: 'border-box' }}
            />
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
            <span style={{ width: '80px', color: '#4b5563' }}>Leader</span>
            <select
              value={tabDialog.leader}
              onChange={(e) => setTabDialog(prev => ({ ...prev, leader: e.target.value }))}
              className="select-format"
              style={{ height: '32px', minHeight: '32px', padding: '0 6px', fontSize: '12px' }}
            >
              <option value="none">None</option>
              <option value="dot">Dot (……)</option>
              <option value="dash">Dash (—)</option>
              <option value="underline">Underline (__)</option>
            </select>
          </label>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginTop: '16px' }}>
          <button
            className="btn-image-import"
            style={{ backgroundColor: '#ef4444', borderColor: '#dc2626', color: '#fff', height: '32px', padding: '0 14px', fontSize: '12px' }}
            onClick={() => {
              const newStops = currentTabStops.filter((_, i) => i !== tabDialog.index)
              setParagraphTabStops(newStops)
              setTabDialog(prev => ({ ...prev, open: false }))
            }}
          >
            Remove
          </button>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              className="btn-image-import"
              style={{ height: '32px', padding: '0 14px', fontSize: '12px' }}
              onClick={() => setTabDialog(prev => ({ ...prev, open: false }))}
            >
              Cancel
            </button>
            <button
              className="btn-image-import"
              style={{ backgroundColor: '#2563eb', borderColor: '#1d4ed8', color: '#fff', height: '32px', padding: '0 14px', fontSize: '12px' }}
              onClick={() => {
                const newStops = currentTabStops.map((stop, i) =>
                  i === tabDialog.index
                    ? { positionCm: roundCm(tabDialog.positionCm), leader: tabDialog.leader }
                    : stop
                )
                setParagraphTabStops(newStops)
                setTabDialog(prev => ({ ...prev, open: false }))
              }}
            >
              Apply
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
