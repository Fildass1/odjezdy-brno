import { FullScreen, FullScreenText, RetryButton } from './FullScreen';

interface Props {
  onRetry: () => void;
}

/** Shown when the app has crashed while drawing a screen. */
export function ErrorScreen({ onRetry }: Props) {
  return (
    <FullScreen>
      <FullScreenText announce>Něco se pokazilo.</FullScreenText>
      <RetryButton onPress={onRetry} />
    </FullScreen>
  );
}
