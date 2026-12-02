import type { FinanceState } from '../types/finance';
import { mcRun, type MonteCarloResult } from '../engine/finance';

export interface MonteCarloWorkerRequest {
  id: number;
  state: FinanceState;
}

export interface MonteCarloWorkerResponse {
  id: number;
  result: MonteCarloResult;
}

self.addEventListener('message', (event: MessageEvent<MonteCarloWorkerRequest>) => {
  const { id, state } = event.data;
  const result = mcRun(state);
  const payload: MonteCarloWorkerResponse = { id, result };
  self.postMessage(payload);
});
