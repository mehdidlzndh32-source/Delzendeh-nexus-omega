import { planRoutes } from '../route-planner-core.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const nodes = ['start','supplier-a','supplier-b','freight-fast','freight-economy','settlement','finish'].map(id => ({ id }));
const edges = [
  { id:'a1',from:'start',to:'supplier-a',cost:10,hours:2,reliability:.99 },
  { id:'a2',from:'supplier-a',to:'freight-fast',cost:20,hours:3,reliability:.99 },
  { id:'a3',from:'freight-fast',to:'settlement',cost:2,hours:1,reliability:.995 },
  { id:'a4',from:'settlement',to:'finish',cost:1,hours:1,reliability:.99 },
  { id:'b1',from:'start',to:'supplier-b',cost:5,hours:10,reliability:.98 },
  { id:'b2',from:'supplier-b',to:'freight-economy',cost:8,hours:12,reliability:.98 },
  { id:'b3',from:'freight-economy',to:'settlement',cost:4,hours:2,reliability:.99 },
  { id:'b4',from:'settlement',to:'finish',cost:1,hours:1,reliability:.99 },
  { id:'disabled',from:'start',to:'finish',cost:0,hours:0,reliability:1,enabled:false }
];

test('returns Pareto routes ordered by a normalized weighted objective', () => {
  const routes = planRoutes({ nodes, edges, source:'start', target:'finish' });
  assert.ok(routes.length >= 2);
  assert.ok(routes[0].score <= routes[1].score);
  assert.ok(routes.every(route => route.reliability > 0 && route.nodes[0] === 'start'));
});
test('respects hard cost, time, and reliability constraints', () => {
  const routes = planRoutes({ nodes, edges, source:'start', target:'finish', constraints:{ maxCost:40, maxHours:8, minReliability:.95 } });
  assert.ok(routes.length > 0);
  assert.ok(routes.every(route => route.totalCost <= 40 && route.totalHours <= 8 && route.reliability >= .95));
});
test('returns an empty result if no path satisfies constraints', () => {
  assert.deepEqual(planRoutes({ nodes, edges, source:'start', target:'finish', constraints:{ maxHours:3 } }), []);
});
test('does not use disabled edges and handles identical source and target', () => {
  const routes = planRoutes({ nodes, edges, source:'start', target:'finish' });
  assert.ok(routes.every(route => !route.edges.some(edge => edge.id === 'disabled')));
  assert.deepEqual(planRoutes({ nodes, edges, source:'start', target:'start' })[0].nodes, ['start']);
});
test('rejects invalid probabilities and unknown endpoints', () => {
  assert.throws(() => planRoutes({ nodes, edges:[{from:'start',to:'finish',cost:1,hours:1,reliability:1.2}], source:'start', target:'finish' }), /Invalid metrics/);
  assert.throws(() => planRoutes({ nodes, edges, source:'missing', target:'finish' }), /must exist/);
});
