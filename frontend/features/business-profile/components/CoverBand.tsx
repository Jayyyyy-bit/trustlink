// features/business-profile/components/CoverBand.tsx
// The band across the top of a profile: a navy wash that deepens to the right, ruled like a
// ledger page, with two soft rings at the far end for depth. Drawn in SVG from the existing
// tokens only (color.primary → color.primaryPressed, color.onPrimary at low opacity), so there is
// no image to load and nothing here that isn't already in the palette.
import { View, StyleSheet } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Line, Rect, Stop } from 'react-native-svg';
import { color } from '../../../components/ui/tokens';

const W = 1100;
const H = 120;
const RULE_GAP = 12;

export function CoverBand() {
  const rules = Array.from({ length: Math.floor(H / RULE_GAP) }, (_, i) => (i + 1) * RULE_GAP);
  return (
    <View style={styles.band} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMaxYMid slice">
        <Defs>
          <LinearGradient id="coverWash" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={color.primary} />
            <Stop offset="1" stopColor={color.primaryPressed} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={W} height={H} fill="url(#coverWash)" />
        {rules.map((y) => (
          <Line key={y} x1={0} y1={y} x2={W} y2={y} stroke={color.onPrimary} strokeOpacity={0.07} strokeWidth={1} />
        ))}
        <Circle cx={W - 120} cy={H * 0.15} r={150} fill="none" stroke={color.onPrimary} strokeOpacity={0.14} strokeWidth={1.5} />
        <Circle cx={W - 120} cy={H * 0.15} r={96} fill="none" stroke={color.onPrimary} strokeOpacity={0.1} strokeWidth={1.5} />
        <Circle cx={W - 120} cy={H * 0.15} r={44} fill={color.onPrimary} fillOpacity={0.06} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { height: H, backgroundColor: color.primary, overflow: 'hidden' },
});
