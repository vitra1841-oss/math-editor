import React from 'react'

export function SaveStatusIndicator({ saveStatus }) {
  const isError = saveStatus === 'Save failed'
  const isSaving = saveStatus === 'Saving...'
  const color = isSaving ? '#2563eb' : saveStatus.startsWith('Saved') ? '#059669' : '#4b5563'
  const dotColor = isSaving ? '#2563eb' : saveStatus.startsWith('Saved') ? '#059669' : '#9ca3af'

  return (
    <div
      className="save-status-indicator"
      style={{
        position: 'fixed',
        right: '24px',
        bottom: '110px',
        padding: '8px 14px',
        backgroundColor: 'rgba(255, 255, 255, 0.95)',
        border: '1px solid #e5e7eb',
        borderRadius: '20px',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
        backdropFilter: 'blur(8px)',
        fontSize: '12px',
        fontWeight: '600',
        color,
        zIndex: 1050,
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        transition: 'all 0.3s ease',
        pointerEvents: 'none',
        fontFamily: 'var(--font-sans), sans-serif',
      }}
    >
      <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: dotColor, display: 'inline-block', animation: isSaving ? 'pulse 1.2s infinite ease-in-out' : 'none' }} />
      {isSaving && (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="spin">
          <polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" />
          <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
        </svg>
      )}
      {!isSaving && !isError && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12" /></svg>}
      {isError && <span style={{ fontWeight: 700 }}>!</span>}
      <span>{saveStatus}</span>
    </div>
  )
}
