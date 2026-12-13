import type {Row} from './data';

// Keep the stored number for audits and concurrency checks.
export function displayReplacedCarnetPlan(rows: Row[], sales: Row[]): Row[] {
 const carnetIds = new Set(sales.filter(s => s.status === 'Ativa' && s.payment_method === 'Carnê').map(s => s.id));
 const groups = new Map<string, Row[]>();
 for (const row of rows) {
  if (!carnetIds.has(row.sale_id)) continue;
  const group = groups.get(row.sale_id) ?? [];
  group.push(row);
  groups.set(row.sale_id, group);
 }
 const labels = new Map<string, number>();
 for (const group of groups.values()) {
  const current = group.filter(row => !row.canceled).sort((a, b) => a.number - b.number);
  const first = current[0]?.number;
  // Only relabel a full replacement; leave normal and partially edited plans alone.
  if (!Number.isSafeInteger(first) || first <= 1 ||
      !group.some(row => row.canceled && row.number < first) ||
      !current.every((row, index) => row.number === first + index)) continue;
  current.sort((a, b) => a.due_date.localeCompare(b.due_date) || a.number - b.number);
  current.forEach((row, index) => labels.set(row.id, index + 1));
 }
 return rows.map(row => labels.has(row.id) ? {...row, display_number: labels.get(row.id)} : row);
}
