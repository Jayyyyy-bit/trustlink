// features/onboarding/components/LocationMap.tsx
// A small map that glides to the chosen city and drops a pin on it. Display only: it shows
// the city, not an address, so there is nothing to drag.
//
// Drawn from OpenStreetMap's standard tiles as plain images, so it needs no map library or
// API key and works the same on every platform. OSM's tile policy requires the credit in
// the corner and no bulk fetching, so only tiles around cities actually chosen are loaded.

import { useEffect, useState } from 'react';
import { Image, Linking, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { MapPin } from 'lucide-react-native';
import { color, font, fontSize, iconSize, radius, space } from '../../../components/ui/tokens';
import { NCR_CENTER, NCR_LOCALITIES, NCR_PROVINCE, type LatLon } from '../ncr';

const TILE = 256;
const ZOOM = 12;
const MAP_HEIGHT = 220;
const PAN_MS = 700;
const PIN_DROP = 18;

interface Point {
  x: number;
  y: number;
}

/** Web Mercator pixel position at ZOOM. */
function project({ lat, lon }: LatLon): Point {
  const world = TILE * 2 ** ZOOM;
  const rad = (lat * Math.PI) / 180;
  return {
    x: ((lon + 180) / 360) * world,
    y: ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * world,
  };
}

// Tiles are placed relative to this, so positions stay small numbers.
const ORIGIN = project(NCR_CENTER);

function centerOf(city: string): Point {
  const p = project(NCR_LOCALITIES.find((l) => l.name === city)?.center ?? NCR_CENTER);
  return { x: p.x - ORIGIN.x, y: p.y - ORIGIN.y };
}

/** Keys ("x/y") of the tiles covering the map when it is centred on `city`. */
function tilesAround(city: string, width: number): string[] {
  const c = centerOf(city);
  const index = (offset: number, origin: number) => Math.floor((offset + origin) / TILE);
  const keys: string[] = [];
  for (let x = index(c.x - width / 2, ORIGIN.x); x <= index(c.x + width / 2, ORIGIN.x); x++) {
    for (let y = index(c.y - MAP_HEIGHT / 2, ORIGIN.y); y <= index(c.y + MAP_HEIGHT / 2, ORIGIN.y); y++) {
      keys.push(`${x}/${y}`);
    }
  }
  return keys;
}

export function LocationMap({ city }: { city: string }) {
  const [width, setWidth] = useState(0);
  // Every city shown so far: the one being left has to stay drawn while the map moves away.
  const [visited, setVisited] = useState<string[]>([city]);

  const start = centerOf(city);
  const centerX = useSharedValue(start.x);
  const centerY = useSharedValue(start.y);
  const pinLift = useSharedValue(0);
  const pinOpacity = useSharedValue(city ? 1 : 0);

  useEffect(() => {
    setVisited((prev) => (prev.includes(city) ? prev : [...prev, city]));
    const target = centerOf(city);
    if (target.x === centerX.value && target.y === centerY.value) return;
    const pan = { duration: PAN_MS, easing: Easing.inOut(Easing.cubic) };
    centerX.value = withTiming(target.x, pan);
    centerY.value = withTiming(target.y, pan);
    pinOpacity.value = withTiming(city ? 1 : 0, { duration: PAN_MS / 2 });
    pinLift.value = -PIN_DROP;
    pinLift.value = withDelay(PAN_MS * 0.7, withTiming(0, { duration: PAN_MS / 2, easing: Easing.bounce }));
  }, [city, centerX, centerY, pinLift, pinOpacity]);

  // Whole pixels only, or hairline gaps show between tiles.
  const tilesStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: Math.round(width / 2 - centerX.value) }, { translateY: Math.round(MAP_HEIGHT / 2 - centerY.value) }],
  }));
  const pinStyle = useAnimatedStyle(() => ({ opacity: pinOpacity.value, transform: [{ translateY: pinLift.value }] }));

  const tiles = width ? Array.from(new Set(visited.flatMap((c) => tilesAround(c, width)))) : [];

  return (
    <View style={styles.map} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
        accessible
        accessibilityRole="image"
        accessibilityLabel={city ? `Map with a pin on ${city}` : `Map of ${NCR_PROVINCE}`}
      >
        <Animated.View style={[styles.tiles, tilesStyle]}>
          {tiles.map((key) => {
            const [x, y] = key.split('/').map(Number);
            return (
              <Image
                key={key}
                source={{ uri: `https://tile.openstreetmap.org/${ZOOM}/${key}.png` }}
                style={[styles.tile, { left: Math.round(x * TILE - ORIGIN.x), top: Math.round(y * TILE - ORIGIN.y) }]}
              />
            );
          })}
        </Animated.View>
        <View style={styles.pinAnchor}>
          <Animated.View style={pinStyle}>
            <MapPin size={iconSize.xl} color={color.onPrimary} fill={color.primary} strokeWidth={1.5} />
          </Animated.View>
        </View>
      </View>

      <View style={styles.caption} pointerEvents="none">
        <Text style={styles.captionText}>{city ? `${city}, ${NCR_PROVINCE}` : 'Choose a city to place your pin'}</Text>
      </View>
      <Text
        style={styles.credit}
        accessibilityRole="link"
        onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright')}
      >
        © OpenStreetMap contributors
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  map: { height: MAP_HEIGHT, borderRadius: radius.lg, borderWidth: 1, borderColor: color.border, backgroundColor: color.surfaceSunken, overflow: 'hidden' },
  tiles: { position: 'absolute', left: 0, top: 0 },
  tile: { position: 'absolute', width: TILE, height: TILE },
  // Ends at the map's centre, so the pin's tip (not its middle) marks the city.
  pinAnchor: { position: 'absolute', left: 0, right: 0, top: 0, height: MAP_HEIGHT / 2, alignItems: 'center', justifyContent: 'flex-end' },
  caption: { position: 'absolute', left: space.sm, top: space.sm, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs },
  captionText: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.ink },
  credit: { position: 'absolute', right: 0, bottom: 0, backgroundColor: color.surface, borderTopLeftRadius: radius.md, paddingHorizontal: space.sm, paddingVertical: space.xs, fontFamily: font.body, fontSize: fontSize.micro, color: color.inkMuted },
});
