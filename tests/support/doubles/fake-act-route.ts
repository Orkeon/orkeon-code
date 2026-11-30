// FakeActRoute: the route of a spawned agent's act, recording every task it is asked about and answering `answer`
// (the act left where its crew runs, unless a test sets it). Hand its `route` to the agent under test.
import type { ActRoute, RouteTask, Routed } from "../../../src/shared/application/agents/route-agent.ts";
import { NOT_MOVED } from "../../../src/shared/application/agents/route-agent.ts";

export class FakeActRoute {
  asked: RouteTask[] = [];
  answer: Routed = NOT_MOVED;

  readonly route: ActRoute = async (task: RouteTask): Promise<Routed> => {
    this.asked.push(task);
    return this.answer;
  };
}
