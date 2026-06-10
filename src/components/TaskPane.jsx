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

  if (!isPaneOpen) return null

  return (
    <aside ref={ref} className={`math-task-pane ${isPaneOpen ? 'is-open' : ''}`} style={{ top: '154px' }}>
      <div className="pane-header">
        <h3 className="pane-title">Import from Image</h3>
        <button onClick={onClose} className="btn-close-pane" title="Close Panel">{'×'}</button>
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
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="upload-icon"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
              <p className="upload-text"><strong>Drag & drop</strong> image here, <br /><strong>paste (Ctrl+V)</strong>, or <br /><strong>click</strong> to browse</p>
            </div>
          )}
        </div>
        <input type="file" ref={fileInputRef} onChange={(e) => { const file = e.target.files?.[0]; if (file) processImageFile(file); e.target.value = '' }} accept="image/png, image/jpeg" style={{ display: 'none' }} />
        {isLoading && <div className="pane-loading-bar"><span className="spinner" />Analyzing equations...</div>}
        {successCount !== null && <div className="pane-success-banner"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="success-icon"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Inserted to canvas</span></div>}
        {errorMsg && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', margin: '8px 0' }}>
            <div className="pane-error-banner" style={{ margin: 0 }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="error-icon" style={{ flexShrink: 0 }}><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg><span>{errorMsg}</span></div>
            {lastProcessedFile && <button onClick={() => processImageFile(lastProcessedFile)} className="pane-retry-btn"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ marginRight: '6px' }}><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l.73-.73" /></svg>Try Again</button>}
          </div>
        )}
        <div className="pane-instructions"><h4>Instructions:</h4><ul><li>Supports standard <strong>PNG</strong> and <strong>JPEG</strong> formats.</li><li>Ensure formula handwriting or screenshot is clear.</li><li>Global keyboard paste (<strong>Ctrl+V</strong>) automatically triggers extraction when this panel is open.</li></ul></div>
      </div>
    </aside>
  )
})
