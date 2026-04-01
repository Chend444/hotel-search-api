import type { Response } from "express";

export type SseEvent = {
  event: string;
  data: unknown;
};

export class ResultStreamer {
  private readonly res: Response;
  private heartbeatTimer: NodeJS.Timeout | undefined;

  constructor(res: Response) {
    this.res = res;
  }

  init(): void {
    this.res.status(200);
    this.res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    this.res.setHeader("Cache-Control", "no-cache, no-transform");
    this.res.setHeader("Connection", "keep-alive");
    this.res.setHeader("X-Accel-Buffering", "no");
    this.res.flushHeaders?.();

    // Send a comment line immediately so proxies open the stream.
    this.res.write(`: connected\n\n`);

    this.heartbeatTimer = setInterval(() => {
      this.res.write(`: heartbeat ${Date.now()}\n\n`);
    }, 15000);
  }

  send(evt: SseEvent): void {
    this.res.write(`event: ${evt.event}\n`);
    this.res.write(`data: ${JSON.stringify(evt.data)}\n\n`);
  }

  close(): void {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = undefined;
    this.res.end();
  }
}

