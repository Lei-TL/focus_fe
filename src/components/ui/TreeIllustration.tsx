import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

type Props = {
  style?: StyleProp<ViewStyle>;
};

/**
 * Hand-built garden scene (react-native-svg, no Skia). It stays decorative:
 * screen readers skip it and the surrounding card carries the real content.
 */
export function TreeIllustration({ style }: Props) {
  return (
    <View accessible={false} pointerEvents="none" style={[styles.container, style]}>
      <Svg height="100%" viewBox="0 0 320 240" width="100%">
        <G opacity={0.95}>
          <Circle cx={258} cy={52} fill="#F8E7D2" r={28} />
          <Circle cx={258} cy={52} fill="#F2C98D" opacity={0.45} r={17} />
        </G>

        <Path
          d="M0 152 Q 58 116 126 146 T 320 128 V 240 H 0 Z"
          fill="#DCE8D5"
        />
        <Path
          d="M0 180 Q 74 148 152 176 T 320 158 V 240 H 0 Z"
          fill="#C6DABA"
        />
        <Path
          d="M0 208 Q 102 174 192 204 T 320 192 V 240 H 0 Z"
          fill="#AFC89D"
        />

        <G opacity={0.35}>
          <Ellipse cx={208} cy={232} fill="#7E9B6A" rx={58} ry={8} />
          <Ellipse cx={64} cy={236} fill="#7E9B6A" rx={36} ry={5} />
        </G>

        <G>
          <Path
            d="M195 228 C 193 202 190 180 187 157 L 201 155 C 204 180 208 202 210 228 Z"
            fill="#8A6240"
          />
          <Path
            d="M192 184 C 179 174 170 168 160 164"
            fill="none"
            stroke="#8A6240"
            strokeLinecap="round"
            strokeWidth={7}
          />
          <Path
            d="M202 174 C 214 164 223 158 232 154"
            fill="none"
            stroke="#8A6240"
            strokeLinecap="round"
            strokeWidth={7}
          />
        </G>

        <G>
          <Circle cx={160} cy={134} fill="#6F9360" r={34} />
          <Circle cx={190} cy={110} fill="#7E9B6A" r={42} />
          <Circle cx={222} cy={136} fill="#5F8452" r={31} />
          <Circle cx={190} cy={150} fill="#8FAA7C" r={30} />
          <Circle cx={178} cy={96} fill="#A9C092" opacity={0.55} r={13} />
          <Circle cx={218} cy={112} fill="#A9C092" opacity={0.4} r={10} />
          <Circle cx={146} cy={118} fill="#BCD1A8" opacity={0.4} r={9} />
        </G>

        <G fill="#7E9B6A">
          <Circle cx={82} cy={204} r={18} />
          <Circle cx={98} cy={212} r={13} />
          <Circle cx={66} cy={214} r={12} />
        </G>
        <G fill="#94AF82" opacity={0.85}>
          <Circle cx={282} cy={214} r={14} />
          <Circle cx={298} cy={222} r={10} />
        </G>

        <G fill="#D9822B" opacity={0.55}>
          <Circle cx={136} cy={78} r={3.5} />
          <Circle cx={250} cy={88} r={3} />
          <Circle cx={112} cy={160} r={2.5} />
        </G>
        <G fill="#7E9B6A" opacity={0.45}>
          <Ellipse cx={268} cy={118} rx={5} ry={3} transform="rotate(-24 268 118)" />
          <Ellipse cx={126} cy={104} rx={4} ry={2.5} transform="rotate(18 126 104)" />
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
});
