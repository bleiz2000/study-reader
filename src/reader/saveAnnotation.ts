import type { Annotation, Profile } from '../storage';

export function saveAnnotation(
  profile: Profile, update: (patch: Partial<Profile>) => boolean, value: Annotation, remove = false,
) {
  const annotations = profile.annotations.filter(item => item.id !== value.id);
  if (!remove) annotations.push(value);
  return update({annotations});
}
