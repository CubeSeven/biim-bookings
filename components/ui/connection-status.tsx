"use client"

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Wifi, WifiOff, AlertTriangle, RefreshCw } from 'lucide-react'

interface ConnectionStatusProps {
  isConnected: boolean
  status: 'connecting' | 'connected' | 'disconnected' | 'error'
  quality: 'excellent' | 'good' | 'fair' | 'poor' | null
  error: string | null
  retryCount: number
  onManualReconnect?: () => void
}

export function ConnectionStatus({
  isConnected,
  status,
  quality,
  error,
  retryCount,
  onManualReconnect
}: ConnectionStatusProps) {
  const getStatusColor = () => {
    switch (status) {
      case 'connected':
        return quality === 'excellent' ? 'bg-green-500' :
               quality === 'good' ? 'bg-blue-500' :
               quality === 'fair' ? 'bg-yellow-500' : 'bg-orange-500'
      case 'connecting':
        return 'bg-yellow-500 animate-pulse'
      case 'error':
        return 'bg-red-500 animate-pulse'
      default:
        return 'bg-gray-500'
    }
  }

  const getStatusText = () => {
    switch (status) {
      case 'connected':
        return quality ? `Live (${quality})` : 'Live'
      case 'connecting':
        return 'Connecting...'
      case 'error':
        return error || 'Connection Error'
      default:
        return 'Offline'
    }
  }

  const getStatusIcon = () => {
    switch (status) {
      case 'connected':
        return <Wifi className="h-3 w-3" />
      case 'connecting':
        return <RefreshCw className="h-3 w-3 animate-spin" />
      case 'error':
        return <AlertTriangle className="h-3 w-3" />
      default:
        return <WifiOff className="h-3 w-3" />
    }
  }

  return (
    <div className="flex items-center gap-2 p-2 bg-muted/30 rounded-lg border">
      <div className="flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full transition-all duration-300 ${getStatusColor()}`} />
        <span className="text-sm font-medium flex items-center gap-1">
          {getStatusIcon()}
          {getStatusText()}
        </span>
      </div>
      
      {retryCount > 0 && (
        <Badge variant="secondary" className="text-xs">
          Retry #{retryCount}
        </Badge>
      )}
      
      {status === 'error' && onManualReconnect && (
        <Button
          size="sm"
          variant="outline"
          onClick={onManualReconnect}
          className="h-6 px-2 text-xs"
        >
          <RefreshCw className="h-3 w-3 mr-1" />
          Reconnect
        </Button>
      )}
    </div>
  )
}

// Compact version for header
export function ConnectionStatusCompact({
  isConnected,
  status,
  quality,
  onManualReconnect
}: Omit<ConnectionStatusProps, 'error' | 'retryCount'>) {
  const getDotColor = () => {
    switch (status) {
      case 'connected':
        return quality === 'excellent' ? 'bg-green-500' :
               quality === 'good' ? 'bg-blue-500' :
               quality === 'fair' ? 'bg-yellow-500' : 'bg-orange-500'
      case 'connecting':
        return 'bg-yellow-500 animate-pulse'
      case 'error':
        return 'bg-red-500 animate-pulse'
      default:
        return 'bg-gray-500'
    }
  }

  return (
    <div className="flex items-center gap-2">
      <div className={`w-2 h-2 rounded-full transition-all duration-500 ${getDotColor()}`} />
      <span className="text-sm text-muted-foreground">
        {status === 'connected' ? 'Live' :
         status === 'connecting' ? 'Connecting...' :
         status === 'error' ? 'Error' : 'Offline'}
      </span>
      {status !== 'connected' && onManualReconnect && (
        <button
          onClick={onManualReconnect}
          className="text-xs text-blue-600 hover:text-blue-800 underline"
        >
          Reconnect
        </button>
      )}
    </div>
  )
}