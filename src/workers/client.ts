import type { WorkerCommand, WorkerEvent } from './protocol';

type EventListener = (event: WorkerEvent) => void;

class BatchWorkerClient {
  private worker: Worker | null = null;
  private listeners = new Set<EventListener>();

  private ensureWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL('./batch.worker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (event: MessageEvent<WorkerEvent>) => {
        for (const listener of this.listeners) {
          listener(event.data);
        }
      };
    }
    return this.worker;
  }

  public subscribe(listener: EventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public send(command: WorkerCommand): void {
    this.ensureWorker().postMessage(command);
  }

  public cancel(requestId: string): void {
    this.ensureWorker().postMessage({ type: 'CANCEL_BATCH', requestId });
  }

  public nextRequestId(): string {
    return crypto.randomUUID();
  }
}

export const workerClient = new BatchWorkerClient();
