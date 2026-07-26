import { NativeBridge } from '../bridge/NativeBridge';

export class HeartbeatService {
  private isMonitoring = false;

  public startMonitoring(onTamperDetected?: (reason: string) => void) {
    if (this.isMonitoring) return;
    this.isMonitoring = true;

    NativeBridge.onWatchdogHeartbeat((data) => {
      if (!data.accessibilityActive) {
        onTamperDetected?.('Accessibility Service inactive or killed by OS');
      }
    });
  }

  public stopMonitoring() {
    this.isMonitoring = false;
  }
}

export const heartbeatService = new HeartbeatService();
