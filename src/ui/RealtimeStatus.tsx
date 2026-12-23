import { Text } from 'react-native';
import { realtimeLabel } from './format';

interface Props {
  live: boolean;
  updatedAt: number | null;
  now: number;
}

/** Says how fresh the real-time data is, or that there is none. Takes the text style of its parent. */
export function RealtimeStatus({ live, updatedAt, now }: Props) {
  return <Text>{realtimeLabel(live, updatedAt, now)}</Text>;
}
