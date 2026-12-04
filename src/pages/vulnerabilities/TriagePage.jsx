import { VulnerabilityList } from './VulnerabilitiesPage'

// The vulnerabilities to decide on: those that affect the inventory, or may, and nobody has acknowledged yet. A
// decision that is reopened comes back here.
export default function TriagePage() {
  return <VulnerabilityList triage />
}
