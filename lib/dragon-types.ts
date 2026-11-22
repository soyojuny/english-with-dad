export type DragonElement = "fire" | "thunder" | "ice";
export type DragonSkill = "fly" | "tail-attack" | "clone" | "breath";
export type DragonFoodId = "lava-apple" | "bone-meat" | "gold-star" | "fire-apple" | "thunder-grapes" | "aurora-star";
export type DragonSlot = "background" | "left" | "right";
export type DragonPlacement = { itemId: string | null; x: number; y: number };
export type DragonDecor = Record<DragonSlot, DragonPlacement>;
export type Dragon = {
  id: string;
  egg: number;
  selectedDate: string;
  days: number;
  element: DragonElement | null;
  skills: DragonSkill[];
  upgradedSkills?: DragonSkill[];
  decor: DragonDecor;
  version: number;
};
export type DragonItem = {
  id: string;
  name: string;
  kind: "background" | "prop" | "food";
  art: string;
  free: boolean;
};
export type DragonWorld = {
  today: string;
  credited: boolean;
  eligible: boolean;
  totalDays: number;
  credits: number;
  owned: string[];
  dragons: Dragon[];
  catalog: DragonItem[];
};
export type DragonAction =
  | { action: "sync" }
  | { action: "egg"; id: string; egg: number }
  | { action: "element"; id: string; element: DragonElement }
  | { action: "claim"; itemId: string }
  | { action: "upgrade"; id: string; skill: DragonSkill }
  | { action: "skill"; id: string; skill: DragonSkill }
  | { action: "decorate"; id: string; version: number; decor: DragonDecor };
