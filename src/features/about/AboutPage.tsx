import {
  IonContent,
  IonHeader,
  IonIcon,
  IonPage,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { shieldCheckmarkOutline } from 'ionicons/icons';
import { getAppConfig } from '../../shared/config/env';
import { BrandMark } from '../../shared/ui/BrandMark';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';

export function AboutPage() {
  const { appName, appVersion, environment } = getAppConfig();

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle className="br-header-title">About &amp; Privacy</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <ScreenContainer id="main-content" ariaLabel="About and privacy">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--br-space-3)',
              marginBottom: 'var(--br-space-4)',
            }}
          >
            <BrandMark size={36} />
            <div>
              <h1 className="br-page-heading" style={{ marginBottom: 0 }}>
                {appName}
              </h1>
              <p className="br-row__desc">
                Version {appVersion} · {environment}
              </p>
            </div>
          </div>

          <section className="br-section" aria-labelledby="privacy-title">
            <h2 id="privacy-title" className="br-section-title">
              Privacy commitments
            </h2>
            <div className="br-card">
              <div className="br-row">
                <div>
                  <h3 className="br-row__title">Offline-first by design</h3>
                  <p className="br-row__desc">
                    Your documents remain on your device. No account is required
                    and PDFs are never uploaded to a server for rendering.
                  </p>
                </div>
                <IonIcon
                  icon={shieldCheckmarkOutline}
                  aria-hidden="true"
                  style={{ color: 'var(--br-accent)', fontSize: '1.35rem' }}
                />
              </div>
              <div className="br-row">
                <div>
                  <h3 className="br-row__title">No ads while reading</h3>
                  <p className="br-row__desc">
                    The reading surface stays focused and free of
                    advertisements.
                  </p>
                </div>
              </div>
              <div className="br-row">
                <div>
                  <h3 className="br-row__title">No document telemetry</h3>
                  <p className="br-row__desc">
                    Document contents, titles, and reading notes are kept out of
                    diagnostics and logs.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="br-section" aria-labelledby="comfort-title">
            <h2 id="comfort-title" className="br-section-title">
              Display comfort notice
            </h2>
            <div className="br-card">
              <p className="br-row__desc">
                Light, cream, sepia, and dark themes are personal visual comfort
                preferences. They are not medical features and do not guarantee
                eye protection.
              </p>
            </div>
          </section>

          <section className="br-section" aria-labelledby="policy-title">
            <h2 id="policy-title" className="br-section-title">
              Policy &amp; release details
            </h2>
            <div className="br-card">
              <p className="br-row__desc">
                The published privacy policy URL, Data Safety disclosures, and
                support contact details will be finalized during Phase 11 (Play
                Store preparation).
              </p>
            </div>
          </section>
        </ScreenContainer>
      </IonContent>
    </IonPage>
  );
}

export default AboutPage;
