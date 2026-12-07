/* Deterministic multi-objective route planner. No external actions or payment execution. */
export function planRoutes({ nodes, edges, source, target, weights = {}, constraints = {}, limit = 5, maxHops = 12 }) {
  if (!Array.isArray(nodes) || !Array.isArray(edges)) throw new TypeError('nodes and edges must be arrays');
  const nodeIds = new Set(nodes.map(node => node.id));
  if (!nodeIds.has(source) || !nodeIds.has(target)) throw new Error('source and target must exist in the graph');
  if (source === target) return [{ nodes: [source], edges: [], totalCost: 0, totalHours: 0, reliability: 1, score: 0 }];
  const safeLimit = Math.max(1, Math.min(Number.isInteger(limit) ? limit : 5, 20));
  const safeMaxHops = Math.max(1, Math.min(Number.isInteger(maxHops) ? maxHops : 12, 20));
  const w = {
    cost: finiteNonNegative(weights.cost, 0.45),
    time: finiteNonNegative(weights.time, 0.35),
    risk: finiteNonNegative(weights.risk, 0.20)
  };
  const totalWeight = w.cost + w.time + w.risk;
  if (!totalWeight) throw new Error('At least one objective weight must be positive');
  w.cost /= totalWeight; w.time /= totalWeight; w.risk /= totalWeight;

  const maxCost = optionalNonNegative(constraints.maxCost);
  const maxHours = optionalNonNegative(constraints.maxHours);
  const minReliability = constraints.minReliability == null ? 0 : Number(constraints.minReliability);
  if (!Number.isFinite(minReliability) || minReliability < 0 || minReliability > 1) throw new Error('minReliability must be between 0 and 1');
  const adjacency = new Map(nodes.map(node => [node.id, []]));
  for (const edge of edges) {
    if (!nodeIds.has(edge.from) || !nodeIds.has(edge.to)) throw new Error(`Unknown node on edge ${edge.id ?? ''}`);
    if (!Number.isFinite(edge.cost) || edge.cost < 0 || !Number.isFinite(edge.hours) || edge.hours < 0 || !Number.isFinite(edge.reliability) || edge.reliability <= 0 || edge.reliability > 1) {
      throw new Error(`Invalid metrics on edge ${edge.id ?? ''}`);
    }
    if (edge.enabled === false) continue;
    adjacency.get(edge.from).push(edge);
  }

  // Enumerate bounded simple paths, then keep the Pareto frontier. This is predictable
  // for small curated graphs and avoids claiming a global optimum for arbitrary routing.
  const candidates = [];
  let expanded = 0;
  const maxExpanded = 100000;
  function walk(current, visited, pathNodes, pathEdges, cost, hours, reliability) {
    if (++expanded > maxExpanded || pathEdges.length > safeMaxHops) return;
    if (current === target) {
      if ((maxCost == null || cost <= maxCost) && (maxHours == null || hours <= maxHours) && reliability >= minReliability) {
        candidates.push({ nodes: pathNodes, edges: pathEdges, totalCost: cost, totalHours: hours, reliability });
      }
      return;
    }
    for (const edge of adjacency.get(current) ?? []) {
      if (visited.has(edge.to)) continue;
      const nextCost = cost + edge.cost;
      const nextHours = hours + edge.hours;
      const nextReliability = reliability * edge.reliability;
      if (maxCost != null && nextCost > maxCost) continue;
      if (maxHours != null && nextHours > maxHours) continue;
      const nextVisited = new Set(visited); nextVisited.add(edge.to);
      walk(edge.to, nextVisited, [...pathNodes, edge.to], [...pathEdges, edge], nextCost, nextHours, nextReliability);
    }
  }
  walk(source, new Set([source]), [source], [], 0, 0, 1);
  if (expanded > maxExpanded) throw new Error('Graph search budget exceeded; reduce graph size or maxHops');
  if (!candidates.length) return [];

  const maxCandidateCost = Math.max(...candidates.map(route => route.totalCost), 1);
  const maxCandidateHours = Math.max(...candidates.map(route => route.totalHours), 1);
  for (const route of candidates) {
    const normalizedCost = route.totalCost / maxCandidateCost;
    const normalizedTime = route.totalHours / maxCandidateHours;
    const risk = 1 - route.reliability;
    route.score = w.cost * normalizedCost + w.time * normalizedTime + w.risk * risk;
  }
  const pareto = candidates.filter(route => !candidates.some(other => other !== route &&
    other.totalCost <= route.totalCost && other.totalHours <= route.totalHours && other.reliability >= route.reliability &&
    (other.totalCost < route.totalCost || other.totalHours < route.totalHours || other.reliability > route.reliability)));
  return pareto.sort((a, b) => a.score - b.score || a.totalCost - b.totalCost).slice(0, safeLimit);
}

function finiteNonNegative(value, fallback) {
  const n = value == null ? fallback : Number(value);
  if (!Number.isFinite(n) || n < 0) throw new Error('weights must be finite non-negative numbers');
  return n;
}
function optionalNonNegative(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new Error('constraints must be finite non-negative numbers');
  return n;
}
