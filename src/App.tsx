import { IonApp, setupIonicReact } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';

/* Core CSS required for Ionic components to work properly */
import '@ionic/react/css/core.css';

/* Basic CSS for apps built with Ionic */
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';

/* BookReader design tokens & global styles */
import './shared/theme/tokens.css';
import './shared/theme/global.css';

import { AppShell } from './app/AppShell';
import { ThemeProvider } from './shared/theme/ThemeProvider';

setupIonicReact();

export function App() {
  return (
    <ThemeProvider>
      <IonApp>
        <IonReactRouter>
          <AppShell />
        </IonReactRouter>
      </IonApp>
    </ThemeProvider>
  );
}

export default App;
