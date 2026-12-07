import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { startTrail, trailWanted } from './trail.js'

// Runs the click trail while someone is logged in, where ACEX wants it. Without that nothing listens.
export default function ClickTrail() {
  const { pathname } = useLocation()
  const [trail, setTrail] = useState(null)

  useEffect(() => {
    let running = null
    let gone = false
    trailWanted().then(wanted => {
      if (!wanted || gone) return
      running = startTrail()
      setTrail(running)
    })
    return () => {
      gone = true
      running?.stop()
    }
  }, [])

  useEffect(() => {
    trail?.page()
  }, [trail, pathname])

  return null
}
