# OEM Compatibility & Performance Guide

## 1. OEM Background Battery Optimization Handling
Custom OEM Android skins (Xiaomi MIUI / HyperOS, Samsung OneUI, Vivo FuntouchOS, Oppo ColorOS) implement aggressive background task killers.

### Required Permissions & System Settings
1. **Battery Optimization Exclusion**: `android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`.
2. **Auto-Start / Background Execution**: User must set Crackhead to **"No restrictions"** under Battery saver settings.
3. **Display Over Other Apps**: `android.permission.SYSTEM_ALERT_WINDOW`.
4. **Package Visibility Query**: `android.permission.QUERY_ALL_PACKAGES` & `<queries>` launcher intent filter.

## 2. OEM Accessibility Event Streaming Fix
Standard `typeWindowStateChanged` accessibility events fail on Xiaomi HyperOS/MIUI when scrolling within apps. `accessibility_service_config.xml` MUST maintain:

```xml
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityEventTypes="typeAllMask"
    android:accessibilityFeedbackType="feedbackGeneric"
    android:accessibilityFlags="flagDefault|flagIncludeNotImportantViews"
    android:canRetrieveWindowContent="false"
    android:description="@string/accessibility_service_description" />
```
