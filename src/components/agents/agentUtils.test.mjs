import assert from 'node:assert/strict'
import test from 'node:test'
import { getAgentStatus, timeAgo } from './agentUtils.js'

// A time `seconds` ago, in UTC, written the ways a backend sends it.
const written = seconds => {
  const iso = new Date(Date.now() - seconds * 1000).toISOString()
  return { zulu: iso, offset: iso.replace('Z', '+00:00'), bare: iso.replace('Z', '') }
}

test('an agent that acknowledged a moment ago is live, however the time is written', () => {
  for (const [name, acked_at] of Object.entries(written(30))) {
    assert.equal(getAgentStatus({ acked_at }).label, 'Live', name)
  }
})

test('an agent that has been silent for five minutes is offline, however the time is written', () => {
  for (const [name, acked_at] of Object.entries(written(300))) {
    assert.equal(getAgentStatus({ acked_at }).label, 'Offline', name)
    assert.equal(timeAgo(acked_at), '5m ago', name)
  }
})

test('an agent that never acknowledged is not deployed', () => {
  assert.equal(getAgentStatus({ acked_at: null }).label, 'Not deployed')
  assert.equal(timeAgo(null), 'Never')
})
