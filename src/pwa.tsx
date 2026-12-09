import { useRegisterSW } from 'virtual:pwa-register/react';
import { UpdateBanner } from './ui/UpdateBanner';

/** Registers the service worker (offline use) and offers a newly downloaded version. */
export function PwaUpdate() {
  const { needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker } = useRegisterSW();
  return <UpdateBanner show={needRefresh} onUpdate={() => void updateServiceWorker(true)} onDismiss={() => setNeedRefresh(false)} />;
}
