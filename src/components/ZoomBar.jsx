import React from 'react'

export function ZoomBar({ zoomLevel, setZoomLevel }) {
  return (
    <div className="zoom-bar">
      <button
        className="zoom-btn"
        onClick={() => setZoomLevel(prev => Math.max(50, prev - 10))}
        title="Zoom out"
      >−</button>
      <span className="zoom-label">{zoomLevel}%</span>
      <button
        className="zoom-btn"
        onClick={() => setZoomLevel(prev => Math.min(200, prev + 10))}
        title="Zoom in"
      >+</button>
      <button
        className="zoom-btn"
        onClick={() => setZoomLevel(100)}
        title="Reset zoom"
        style={{ marginLeft: '4px', fontSize: '10px', padding: '0 6px' }}
      >100%</button>
    </div>
  )
}
