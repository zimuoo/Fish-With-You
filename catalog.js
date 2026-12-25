// Blender object, display name, model scale and cruise speed
export const species = [
  ["Scalare", "银神仙鱼", 1.04, 0.32],
  ["Danio", "斑马鱼", 0.84, 0.93],
  ["Neon", "红绿灯鱼", 0.83, 0.71],
  ["Paradise", "中国斗鱼", 1.13, 0.55],
  ["Betta", "泰国斗鱼", 1.03, 0.32],
  ["Cloud", "白云金丝", 0.85, 0.88],
  ["Guppy", "孔雀鱼", 0.85, 0.65],
  ["Parrot", "迷你鹦鹉", 1.14, 0.46],
  ["Medaka", "观背青鳉", 0.8, 0.69],
  ["Skirt", "天使鱼", 0.97, 0.56],
  ["Tiger", "虎皮鱼", 1.04, 0.82],
  ["Blacktail", "黑尾大勾", 1, 0.72],
  ["GoldBarb", "条纹小鲃", 1, 0.74],
  ["Comet", "草金鱼", 1.27, 0.52],
  ["Denison", "一眉道人", 1.23, 0.92],
  ["Ruby", "灯壳鱼类（红色）", 0.85, 0.64],
  ["Gourami", "曼龙鱼", 1.2, 0.42],
  ["Snakehead", "雷龙鱼", 1.42, 0.5],
  ["Ranchu", "兰寿金鱼", 1.24, 0.34],
  ["Discus", "七彩神仙", 1.33, 0.33],
  ["Butterfly", "蝴蝶鲤", 1.34, 0.49],
  ["Altum", "埃及神仙", 1.07, 0.31],
  ["Scarlet", "红衣天使", 0.97, 0.56, "Skirt", 0xff1a2e],
  ["Lemon", "柠檬天使", 0.97, 0.56, "Skirt", 0xffda04],
  ["Berry", "蓝莓天使", 0.97, 0.56, "Skirt", 0x3667e7],
  ["Violet", "紫衣天使", 0.97, 0.56, "Skirt", 0xd113bb],
  ["Apple", "青苹果天使", 0.97, 0.56, "Skirt", 0x9cfa08],
  ["Jade", "翡翠绿天使", 0.97, 0.56, "Skirt", 0x05ec85],
  ["Azure", "蓝斑马鱼", 0.84, 0.93, "Danio", 0x54b8ff],
  ["Coral", "红斑马鱼", 0.84, 0.93, "Danio", 0xff593e],
  ["Lime", "绿斑马鱼", 0.84, 0.93, "Danio", 0x9cef34],
  ["Snail", "苹果螺", 0.21, 0],
  ["Eater", "金苔鼠", 1.12, 0],
  ["WildShrimp", "黑壳虾", 0.215, 0, "Shrimp", 0x4a3425],
  ["FireRed", "极火虾", 0.231, 0, "Shrimp", 0xe52011],
  ["Sunkist", "香吉士虾", 0.212, 0, "Shrimp", 0xff8d18],
  ["Rili", "红琉璃虾", 0.225, 0, "Shrimp", 0xd71310],
  ["Arowana", "金龙鱼", 2.1, 0.65],
];
export const dragonColors = ["蓝底金", "过背金", "辣椒红", "白金银", "翡翠青"];
export const dragonColor = (v = -1) =>
  Math.min(
    dragonColors.length - 1,
    Math.floor(((v + 1) * dragonColors.length) / 2),
  );
export const initialShrimp = [2, 2, 1, 1];
export const order = [2, 1, 0, ...species.slice(3).map((_, i) => i + 3)];
