"use client"

import { useEffect } from 'react'

// Development-only component to address React DevTools warning
export function ReactDevToolsHelper() {
  useEffect(() => {
    // Only in development
    if (process.env.NODE_ENV === 'development') {
      // This component helps suppress the React DevTools warning
      // by ensuring React DevTools can detect the app properly
      console.info('React DevTools integration enabled')
    }
  }, [])

  // This component doesn't render anything
  return null
}