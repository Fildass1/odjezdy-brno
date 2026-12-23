import { ActivityIndicator } from 'react-native';
import { FullScreen, FullScreenText, RetryButton } from './FullScreen';
import { BRAND } from './colors';

interface Props {
  failed: boolean;
  appOutdated: boolean; // the failure is that only a newer app can read the timetable
  onRetry: () => void;
}

/** Shown while the phone has no timetable yet: downloading, or failed with a retry button. */
export function FirstLaunch({ failed, appOutdated, onRetry }: Props) {
  return (
    <FullScreen>
      {failed ? (
        <>
          <FullScreenText announce>
            {appOutdated
              ? 'Aplikace je zastaralá a nový jízdní řád neumí přečíst. Nainstaluj novou verzi aplikace.'
              : 'Jízdní řád se nepodařilo stáhnout. Zkontroluj připojení a zkus to znovu.'}
          </FullScreenText>
          <RetryButton onPress={onRetry} />
        </>
      ) : (
        <>
          <ActivityIndicator size="large" color={BRAND} />
          <FullScreenText>Stahuji jízdní řád… (potřebuje internet)</FullScreenText>
        </>
      )}
    </FullScreen>
  );
}
