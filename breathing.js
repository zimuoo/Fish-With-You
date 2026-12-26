export function breathe(model, phase, bite = 0) {
  const cycle = phase + 0.14 * Math.sin(phase * 0.37);
  const inhale = Math.max(1.42 * bite, (0.5 + 0.5 * Math.sin(cycle)) ** 2);
  const exhale = (0.5 + 0.5 * Math.sin(cycle - 2.24)) ** 2;
  for (const part of model.children) {
    const keys = part.morphTargetDictionary;
    if (keys?.Inhale != null) part.morphTargetInfluences[keys.Inhale] = inhale;
    if (keys?.Exhale != null) part.morphTargetInfluences[keys.Exhale] = exhale;
  }
}
