// App entry: the router, plus the task handler Android calls to draw the home-screen widget.
import 'expo-router/entry';

import { widgetModule } from './src/widget';

widgetModule()?.registerTask();
