import { createContext, useContext } from 'react'

export const RealtimeContext = createContext({
  online: null,
  wins: [],
  connected: false,
  identified: false,
  available: true,
  socket: null,
  holdBalance: () => {},
})
export const useRealtime = () => useContext(RealtimeContext)
