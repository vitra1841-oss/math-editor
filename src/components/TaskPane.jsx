import React, { useRef } from 'react'

export function TaskPane({
  isPaneOpen,
  isLoading,
  errorMsg,
  imagePreview,
  successCount,
  isDragging,
  lastProcessedFile,
  processImageFile,
  setIsDragging,
}) {
  const fileInputRef = useRef(null)

  const handleDragOver = (e) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = () => {
    setIsDragging(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file && file.type.startsWith('image/')) {
      processImageFile(file)
    }
  }

  const handleFileSelect = (event) => {
    const file = event.target.files?.[0]
    if (file) processImageFile(file)
    event.target.value = ''
  }

  if (!isPaneOpen) return null

  return (
    <div className="task-pane" ref={null}>
      <div className="pane-header">
        <h3>Import from Image</h3>
        <p className="pane-subtitle">Extract math equations from an image using AI vision (Groq or Gemini)</p>
      </div>

      <div
        className={`drop-zone ${isDragging ? 'dragging' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleFileSelect}
        />
        {imagePreview ? (
          <img src={imagePreview} alt="Preview" className="drop-zone-preview" />
        ) : (
          <div className="drop-zone-placeholder">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
            <p>Drop image here or click to browse</p>
            <p style={{ fontSize: '11px', color: '#9ca3af' }}>You can also paste (Ctrl+V) an image</p>
          </div>
        )}
      </div>

      {isLoading && (
        <div className="pane-status loading">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="spin">
            <polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" />
            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
          </svg>
          <span>Analyzing image with AI...</span>
        </div>
      )}

      {errorMsg && (
        <div className="pane-status error">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{errorMsg}</span>
          {lastProcessedFile && (
            <button
              className="btn-retry"
              onClick={() => processImageFile(lastProcessedFile)}
            >
              Retry
            </button>
          )}
        </div>
      )}

      {successCount !== null && !isLoading && (
        <div className="pane-status success">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <span>Inserted {successCount} equation{successCount !== 1 ? 's' : ''} successfully</span>
        </div>
      )}
    </div>
  )
}
