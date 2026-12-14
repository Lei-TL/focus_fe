import { useEffect, useState } from 'react';
import { loadData, Skia, type DataSourceParam, type SkImage } from '@shopify/react-native-skia';

// Skia's useImage handles decode failures but its underlying fetch can
// reject without reaching onError. Handle both paths for this web trial.
export function useSafeSkiaImage(source: DataSourceParam, prepare?: (decoded: SkImage) => SkImage) {
  const [image, setImage] = useState<SkImage | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let prepared: SkImage | undefined;
    Promise.resolve()
      .then(() => loadData(source, Skia.Image.MakeImageFromEncoded.bind(Skia.Image)))
      .then((result) => {
        if (!active) return;
        const texture = result && prepare ? prepare(result) : result;
        if (texture && texture !== result) prepared = texture;
        setImage(texture);
        setFailed(texture === null);
      })
      .catch(() => {
        if (active) { setImage(null); setFailed(true); }
      });
    return () => { active = false; prepared?.dispose(); };
  }, [source, prepare]);
  return { image, failed };
}
