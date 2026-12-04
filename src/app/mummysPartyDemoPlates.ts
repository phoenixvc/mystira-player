import type { StoryYaml } from '../schema/story-yaml';
import demoPlateManifest from './mummysPartyDemoPlates.json';

/** Owner-approved labelled ZIP JPGs for the immediate dev demo. Story media and Release pins are separate. */
const plates = demoPlateManifest.plates as Record<string, { zipEntry: string; sha256: string; width: number; height: number }>;

// Proposed rectangles measured on the exact 1376x768 JPGs in Stage #5735.
// Only existing authored choices are bound; the other three printed poster rows have no approved responses.
const demoHitRects: Record<string, Record<string, [number, number, number, number]>> = {
  spot_table: {
    sweets: [0.25, 0.645, 0.048, 0.075], cookies: [0.299, 0.68, 0.053, 0.05],
    punch: [0.405, 0.6, 0.08, 0.14], lantern: [0.353, 0.625, 0.048, 0.093],
  },
  q1_where: {
    poster: [0.074, 0.19, 0.113, 0.497], cat: [0.438, 0.72, 0.128, 0.252],
    witch: [0.626, 0.44, 0.195, 0.517],
  },
  q1_find: {
    rdoors: [0.417, 0.226, 0.168, 0.103], rpaper: [0.417, 0.342, 0.168, 0.104],
    rplugs: [0.417, 0.455, 0.168, 0.1],
  },
  spot_corner: {
    lamp: [0.137, 0.316, 0.112, 0.433], balloons: [0.69, 0.42, 0.12, 0.18],
    chair: [0.69, 0.602, 0.135, 0.303],
  },
};

export function applyMummysPartyDemoPlates(story: StoryYaml): StoryYaml {
  return {
    ...story,
    scenes: story.scenes.map((scene) => {
      if (!Object.hasOwn(plates, scene.id)) return scene;
      const rectangles = demoHitRects[scene.id];
      return {
        ...scene,
        media: { ...scene.media, image: `${import.meta.env.BASE_URL}mummys-party/layouts/${scene.id}.jpg` },
        // The exact JPG already paints these actors, props and captions. Keep their spoken lines and choices.
        cast: [],
        overlays: [],
        ...(scene.id === 'q1_where' ? { branches: [...scene.branches].sort((a, b) =>
          ['poster', 'cat', 'witch'].indexOf(a.object_id ?? '') - ['poster', 'cat', 'witch'].indexOf(b.object_id ?? '')) } : {}),
        ...(rectangles && scene.objects ? { objects: scene.objects.map((object) => {
          const bounds = rectangles[object.id];
          return bounds ? { ...object, geometry: { ...(object.geometry ?? {}), bounds: [...bounds] } } : object;
        }) } : {}),
      };
    }),
  };
}

export { demoPlateManifest };
