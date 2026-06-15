import React, { forwardRef, useRef } from 'react'

export const TaskPane = forwardRef(function TaskPane({
  isPaneOpen,
  isLoading,
  errorMsg,
  imagePreview,
  successCount,
  isDragging,
  lastProcessedFile,
  processImageFile,
  setIsDragging,
  onClose,
}, ref) {
  const fileInputRef = useRef(null)

  return (
    <aside ref={ref} className={`math-task-pane ${isPaneOpen ? 'is-open' : ''}`} style={{ top: '154px' }}>
      <div className="pane-header">
        <h3 className="pane-title">Import from Image</h3>
        <button onClick={onClose} className="btn-close-pane" title="Close Panel">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-x">
            <path stroke="none" d="M0 0h24v24H0z" fill="none" />
            <path d="M18 6l-12 12" />
            <path d="M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div className="pane-content">
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => { e.preventDefault(); setIsDragging(false); const file = e.dataTransfer.files?.[0]; if (file && file.type.startsWith('image/')) processImageFile(file) }}
          className={`pane-upload-zone ${isDragging ? 'is-dragging' : ''} ${imagePreview ? 'has-preview' : ''}`}
        >
          {imagePreview ? (
            <div className="preview-container"><img src={imagePreview} alt="Uploaded Preview" className="preview-thumbnail" /><p className="preview-caption">Click or drop here to change image</p></div>
          ) : (
            <div className="upload-placeholder">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="upload-icon">
                <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2" />
                <path d="M7 9l5 -5l5 5" />
                <path d="M12 4l0 12" />
              </svg>
              <p className="upload-text"><strong>Drag & drop</strong> image here, <br /><strong>paste (Ctrl+V)</strong>, or <br /><strong>click</strong> to browse</p>
            </div>
          )}
        </div>
        <input type="file" ref={fileInputRef} onChange={(e) => { const file = e.target.files?.[0]; if (file) processImageFile(file); e.target.value = '' }} accept="image/png, image/jpeg" style={{ display: 'none' }} />
        {isLoading && <div className="pane-loading-bar"><span className="spinner" />Analyzing equations...</div>}
        {successCount !== null && <div className="pane-success-banner"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="success-icon"><path stroke="none" d="M0 0h24v24H0z" fill="none" /><path d="M5 12l5 5l10 -10" /></svg><span>Inserted to canvas</span></div>}
        {errorMsg && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', margin: '8px 0' }}>
            <div className="pane-error-banner" style={{ margin: 0 }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="error-icon" style={{ flexShrink: 0 }}><path stroke="none" d="M0 0h24v24H0z" fill="none" /><path d="M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0" /><path d="M12 9h.01" /><path d="M11 12h1v4h1" /></svg><span>{errorMsg}</span></div>
            {lastProcessedFile && <button onClick={() => processImageFile(lastProcessedFile)} className="pane-retry-btn"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}><path stroke="none" d="M0 0h24v24H0z" fill="none" /><path d="M4.05 11a8 8 0 1 1 .5 4m-.5 5v-5h5" /></svg>Try Again</button>}
          </div>
        )}
        <div className="pane-instructions"><h4>Instructions:</h4><ul><li>Supports standard <strong>PNG</strong> and <strong>JPEG</strong> formats.</li><li>Ensure formula handwriting or screenshot is clear.</li><li>Global keyboard paste (<strong>Ctrl+V</strong>) automatically triggers extraction when this panel is open.</li></ul></div>
      </div>
    </aside>
  )
})
