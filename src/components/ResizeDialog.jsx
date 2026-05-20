import React from 'react'

export function ResizeDialog({ resizeDialog, setResizeDialog, insertedImages, setInsertedImages, pushCanvasHistory }) {
  if (!resizeDialog.open) return null

  return (
    <div className="modal-overlay" onClick={() => setResizeDialog(prev => ({ ...prev, open: false }))}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <h3 className="modal-title">Resize Image</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
            <span style={{ width: '60px', color: '#4b5563' }}>Width (px)</span>
            <input
              type="number"
              min={10}
              value={resizeDialog.width}
              onChange={(e) => setResizeDialog(prev => ({ ...prev, width: parseInt(e.target.value) || 0 }))}
              className="input-font-name"
              style={{ width: '100px', height: '32px', boxSizing: 'border-box' }}
            />
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
            <span style={{ width: '60px', color: '#4b5563' }}>Height (px)</span>
            <input
              type="number"
              min={10}
              value={resizeDialog.height}
              onChange={(e) => setResizeDialog(prev => ({ ...prev, height: parseInt(e.target.value) || 0 }))}
              className="input-font-name"
              style={{ width: '100px', height: '32px', boxSizing: 'border-box' }}
            />
          </label>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' }}>
          <button
            className="btn-image-import"
            style={{ height: '32px', padding: '0 14px', fontSize: '12px' }}
            onClick={() => setResizeDialog(prev => ({ ...prev, open: false }))}
          >
            Cancel
          </button>
          <button
            className="btn-image-import"
            style={{ backgroundColor: '#2563eb', borderColor: '#1d4ed8', color: '#fff', height: '32px', padding: '0 14px', fontSize: '12px' }}
            onClick={() => {
              const { imageId, width, height } = resizeDialog
              if (!imageId || width <= 0 || height <= 0) return
              pushCanvasHistory()
              setInsertedImages(prev => prev.map(i => i.id === imageId ? { ...i, w: width, h: height } : i))
              setResizeDialog(prev => ({ ...prev, open: false }))
            }}
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  )
}
