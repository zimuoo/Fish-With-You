// The original swimming area is centred at z = 0. Keep animal sizes and soil grain diameters fixed.
const depth = 6;
export const front = depth / 2;
export const depthScale = depth / 4;

// Keep the established swim and planting coordinates at the front of the tank.
export const rear = -8.5;
export const tankDepth = front - rear;
export const tankCenter = (front + rear) / 2;
export const lampZ = -4.74;
export const frontLampZ = 0.55;
