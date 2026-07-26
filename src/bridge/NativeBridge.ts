import { NativeModules, NativeEventEmitter } from 'react-native';

export interface PermissionStatus {
  accessibility: boolean;
  usageStats: boolean;
  overlay: boolean;
  deviceAdmin: boolean;
  battery: boolean;
  notifications: boolean;
  serviceRunning: boolean;
}

export interface InstalledApp {
  packageName: string;
  label: string;
}

export interface BlockTarget {
  packageName: string;
  reason: string;
  cooldownEndsAtMs: number;
}

const { EnforcementBridge } = NativeModules;

class NativeBridgeService {
  private emitter: NativeEventEmitter | null = null;

  constructor() {
    if (EnforcementBridge) {
      this.emitter = new NativeEventEmitter(EnforcementBridge);
    }
  }

  public async startService(): Promise<boolean> {
    if (EnforcementBridge?.startEnforcementService) {
      return await EnforcementBridge.startEnforcementService();
    }
    return true;
  }

  public async stopService(): Promise<boolean> {
    if (EnforcementBridge?.stopEnforcementService) {
      return await EnforcementBridge.stopEnforcementService();
    }
    return true;
  }

  public async checkPermissions(): Promise<PermissionStatus> {
    if (EnforcementBridge?.checkPermissions) {
      return await EnforcementBridge.checkPermissions();
    }
    return {
      accessibility: true,
      usageStats: true,
      overlay: true,
      deviceAdmin: false,
      battery: true,
      notifications: true,
      serviceRunning: true,
    };
  }

  public async openPermissionSettings(
    permissionName: 'accessibility' | 'usageStats' | 'overlay' | 'deviceAdmin' | 'battery' | 'notifications'
  ): Promise<boolean> {
    if (EnforcementBridge?.openPermissionSettings) {
      return await EnforcementBridge.openPermissionSettings(permissionName);
    }
    return true;
  }

  public async getElapsedRealtime(): Promise<number> {
    if (EnforcementBridge?.getElapsedRealtime) {
      return await EnforcementBridge.getElapsedRealtime();
    }
    return Date.now();
  }

  public async updateBlockedPackages(
    blockedMap: Record<string, BlockTarget>,
    failClosed: boolean = false
  ): Promise<boolean> {
    if (EnforcementBridge?.updateBlockedPackages) {
      return await EnforcementBridge.updateBlockedPackages(blockedMap, failClosed);
    }
    return true;
  }

  public async configurePackageLimit(packageName: string, limitMs: number): Promise<boolean> {
    if (EnforcementBridge?.configurePackageLimit) {
      return await EnforcementBridge.configurePackageLimit(packageName, limitMs);
    }
    return true;
  }

  public async getInstalledApps(): Promise<InstalledApp[]> {
    if (EnforcementBridge?.getInstalledApps) {
      return await EnforcementBridge.getInstalledApps();
    }
    return [];
  }

  public onForegroundAppChanged(callback: (data: { packageName: string; isBlocked: boolean; timestamp: number }) => void) {
    if (this.emitter) {
      return this.emitter.addListener('onForegroundAppChanged', callback);
    }
    return { remove: () => {} };
  }

  public onWatchdogHeartbeat(callback: (data: { serviceRunning: boolean; accessibilityActive: boolean; uptimeMs: number }) => void) {
    if (this.emitter) {
      return this.emitter.addListener('onWatchdogHeartbeat', callback);
    }
    return { remove: () => {} };
  }
}

export const NativeBridge = new NativeBridgeService();
