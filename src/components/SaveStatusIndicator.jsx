import React from 'react'

export function SaveStatusIndicator({ saveStatus }) {
  const isError = saveStatus === 'Save failed'
  const isSaving = saveStatus === 'Saving...'

  return (
    <div
      className="save-status-indicator"
      style={{
        background: isError ? 'rgba(239,68,68,0.9)' : isSaving ? 'rgba(245,158,11,0.9)' : 'rgba(16,185,129,0.9)',
      }}
    >
      {isSaving && (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="spin">
          <polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" />
          <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
        </svg>
      )}
      {!isSaving && !isError && (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      )}
      <span>{saveStatus}</span>
    </div>
  )
}
