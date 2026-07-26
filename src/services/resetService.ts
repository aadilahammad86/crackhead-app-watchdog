import { RuleEngineStateMachine } from '../rule-engine/state-machine';

export class ResetService {
  private lastResetDateString: string = '';

  public checkAndTriggerDailyReset(engine: RuleEngineStateMachine, nowTimestamp: number) {
    const currentDate = new Date(nowTimestamp).toISOString().split('T')[0];
    if (this.lastResetDateString !== currentDate) {
      this.lastResetDateString = currentDate;
      engine.triggerDailyReset(nowTimestamp);
    }
  }
}

export const resetService = new ResetService();
