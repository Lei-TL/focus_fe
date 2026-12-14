import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { WORK_ITEM_TYPE_LABELS } from '@/services/work-item-options';
import { getLeafShape, leafOutlinePath, TREE_LEAF_TYPES, typeMotifPath } from './skia-leaf-styles';

function LegendLeaf({ taskType }: { taskType: string | null }) {
  const shape = getLeafShape(taskType, 0.75);
  return <Svg width={48} height={34} viewBox="-28 -20 56 40" accessibilityElementsHidden>
    <Path d={leafOutlinePath(taskType, 0.75, 18)} fill="#4587ae" />
    <G scaleX={shape.aspect} scaleY={shape.crossAspect}>
      {!shape.neutral ? <Path d={typeMotifPath(shape.motif, 18)} fill="none" stroke="#e1f5ff" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" /> : null}
    </G>
  </Svg>;
}

export default function SkiaLeafLegend() {
  const [open, setOpen] = useState(false);
  return <View>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((value) => !value)} style={styles.button}>
      <Text style={styles.buttonText}>{open ? 'Ẩn chú giải loại lá' : 'Xem chú giải loại lá'}</Text>
    </Pressable>
    {open ? <View style={styles.grid}>
      {TREE_LEAF_TYPES.map((type) => <View key={type} style={styles.item} accessibilityLabel={WORK_ITEM_TYPE_LABELS[type]}>
        <LegendLeaf taskType={type} /><Text style={styles.text}>{WORK_ITEM_TYPE_LABELS[type]}</Text>
      </View>)}
      <View style={styles.item} accessibilityLabel="Loại chưa rõ hoặc chưa hỗ trợ">
        <LegendLeaf taskType={null} /><Text style={styles.text}>Chưa rõ</Text>
      </View>
    </View> : null}
  </View>;
}

const styles = StyleSheet.create({
  button: { minHeight: 44, justifyContent: 'center' },
  buttonText: { color: '#126e87', fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 },
  item: { width: '50%', minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 3 },
  text: { color: '#123452', flexShrink: 1, fontSize: 12 },
});
