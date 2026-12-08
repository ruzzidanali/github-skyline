/**
 * Live weather state shared between the 3D scene and the sound: how hard it is raining, the
 * last lightning flash, and how many thunderclaps have been triggered. Written by the scene,
 * read every frame by the lights and by the soundscape.
 */
export const env = { rain: 0, flash: 0, thunder: 0, rainbow: 0 };
