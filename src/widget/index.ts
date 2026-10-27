// Entry to the home-screen widget. Loaded on demand: Expo Go and the web lack its native module and would crash at import.
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

type WidgetModule = typeof import('./TodayWidget');
let mod: WidgetModule | null | undefined;
export function widgetModule() {
  if (mod === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- must stay lazy, see above
      mod = Platform.OS === 'android' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient ? (require('./TodayWidget') as WidgetModule) : null;
    } catch {
      mod = null;
    }
  }
  return mod;
}

// Redraws the widget after today's plan changed; a no-op without a widget on the home screen.
export const refreshWidget = () => widgetModule()?.refreshWidget();
