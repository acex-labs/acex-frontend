import { useState } from 'react'
import { activeFields } from '../components/table/filterFields'

// What a list page with a Filters tab keeps besides its address: which tab is open, how filters are set (from the
// toolbar, a chip or the panel: always from the first page), and how many are in force, for the tab's badge. Apply
// from the panel goes back to the results.
export function useListFilters(fields, params, setParams) {
  const [tab, setTab] = useState('results')
  const setFilters = (values) => setParams({ ...values, offset: 0 })
  const applyFilters = (values) => { setFilters(values); setTab('results') }
  return { tab, setTab, setFilters, applyFilters, activeCount: activeFields(fields, params).length }
}
