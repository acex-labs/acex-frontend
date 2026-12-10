import { apiFetch } from './client.js'

// The catalog of metrics, each with whether some telemetry agent collects it now (`collected`). Without an InfluxDB to
// read it still answers; the queries then fail with 503 and `detail.code` 'not_configured'.
export const fetchMetricCatalog = () => apiFetch('/api/v1/observability/metrics')

// A batch of queries, answered in the same order. A query that could not be answered has `error` and `error_code`:
// 'invalid', 'unavailable' when InfluxDB did not answer (asking again later may help), or 'failed'.
export const queryMetrics = queries =>
  apiFetch('/api/v1/observability/metrics/query', { method: 'POST', body: JSON.stringify({ queries }) })
