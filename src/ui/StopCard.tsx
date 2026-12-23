import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Bundle } from '../../contracts/timetable';
import type { DelayMap } from '../engine/rows';
import { cardStyles } from './cardStyles';
import { CardHeader } from './stopCard/CardHeader';
import { FixNotice } from './stopCard/FixNotice';
import { StopSection } from './stopCard/StopSection';
import { useStopSections } from './stopCard/useStopSections';

interface Props {
  bundle: Bundle;
  now: number;
  delays: DelayMap;
  platforms: number[]; // stable identity: rows are recomputed only when bundle, now, delays or platforms change
  title: string;
  star?: boolean;
  right?: string | undefined;
  accessibilityTitle: string;
  onOpenStop: (platformId: string) => void; // any platform of the stop to open
  collapsed: boolean;
  onToggle: () => void;
  onFix?: (() => void) | undefined; // given when a saved platform is gone from the timetable: shows the notice
}

/** Collapsible favourite or nearby card: departures of its platforms, sectioned by stop; tapping a stop opens its detail. */
export const StopCard = memo(function StopCard({
  bundle,
  now,
  delays,
  platforms,
  title,
  star,
  right,
  accessibilityTitle,
  onOpenStop,
  collapsed,
  onToggle,
  onFix,
}: Props) {
  const sections = useStopSections(bundle, platforms, now, collapsed, delays);
  const multi = sections.length > 1;
  const onHeader = () => {
    const [first] = sections;
    if (collapsed) onToggle();
    else if (first) onOpenStop(first.platformId);
  };
  return (
    <View style={[cardStyles.surface, cardStyles.card, collapsed && styles.cardCollapsed]}>
      <CardHeader
        title={title}
        star={star}
        right={right}
        accessibilityTitle={accessibilityTitle}
        collapsed={collapsed}
        onPress={onHeader}
        onToggle={onToggle}
      />
      {onFix ? <FixNotice onPress={onFix} /> : null}
      {sections.map((s, i) => (
        <StopSection
          key={s.group}
          section={s}
          bundle={bundle}
          now={now}
          multi={multi}
          separated={multi && i > 0}
          onOpenStop={onOpenStop}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  cardCollapsed: { paddingVertical: 2 },
});
