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
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="spin">
          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
          <path d="M4.05 11a8 8 0 1 1 .5 4m-.5 5v-5h5" />
        </svg>
      )}
      {!isSaving && !isError && (
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
          <path d="M5 12l5 5l10 -10" />
        </svg>
      )}
      {isError && (
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
          <path d="M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0" />
          <path d="M12 9h.01" />
          <path d="M11 12h1v4h1" />
        </svg>
      )}
      <span>{saveStatus}</span>
    </div>
  )
}
