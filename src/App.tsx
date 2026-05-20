import { useState } from 'react'
import { prefs } from './storage/prefs'
import { PairingScreen } from './screens/PairingScreen'
import { PlayerScreen }  from './screens/PlayerScreen'

export function App() {
  const [paired, setPaired] = useState(prefs.isPaired)

  if (!paired) {
    return <PairingScreen onPaired={() => setPaired(true)} />
  }
  return <PlayerScreen onUnpaired={() => setPaired(false)} />
}
