import { addBigValues, bigValue, type BigValue } from "../shared/bigValue";
import type { EquipmentSlot, LootItem, ItemRarity } from "./loot";
export type EquipmentLoadout = Partial<Record<EquipmentSlot, string>>;
export interface SalvageInventory { scrap: number; arcaneDust: number; primalCore: number; }
export interface EquipmentBonuses { attack: BigValue; health: BigValue; }
export type EquipmentActionResult<T> = { kind: "success"; value: T } | { kind: "not-found" } | { kind: "already-equipped" };
const SALVAGE: Record<ItemRarity, SalvageInventory> = {
 common:{scrap:1,arcaneDust:0,primalCore:0}, uncommon:{scrap:2,arcaneDust:0,primalCore:0},
 rare:{scrap:2,arcaneDust:1,primalCore:0}, epic:{scrap:3,arcaneDust:2,primalCore:0},
 legendary:{scrap:4,arcaneDust:3,primalCore:0}, mythic:{scrap:5,arcaneDust:4,primalCore:1},
 divine:{scrap:6,arcaneDust:5,primalCore:2}
};
export function createEmptySalvageInventory(): SalvageInventory { return {scrap:0,arcaneDust:0,primalCore:0}; }
export function equipInventoryItem(inventory:LootItem[],loadout:EquipmentLoadout,itemId:string):EquipmentActionResult<{loadout:EquipmentLoadout}> {
 const item=inventory.find(candidate=>candidate.id===itemId);
 return item ? {kind:"success",value:{loadout:{...loadout,[item.slot]:item.id}}} : {kind:"not-found"};
}
export function dismantleInventoryItem(inventory:LootItem[],loadout:EquipmentLoadout,materials:SalvageInventory,itemId:string):EquipmentActionResult<{inventory:LootItem[];materials:SalvageInventory}> {
 const item=inventory.find(candidate=>candidate.id===itemId);
 if(!item) return {kind:"not-found"};
 if(Object.values(loadout).includes(itemId)) return {kind:"already-equipped"};
 const reward=SALVAGE[item.rarity];
 return {kind:"success",value:{inventory:inventory.filter(candidate=>candidate.id!==itemId),materials:{
  scrap:materials.scrap+reward.scrap,arcaneDust:materials.arcaneDust+reward.arcaneDust,primalCore:materials.primalCore+reward.primalCore
 }}};
}
export function getEquipmentBonuses(inventory:LootItem[],loadout:EquipmentLoadout):EquipmentBonuses {
 let attack=bigValue(0),health=bigValue(0);
 const ids=new Set(Object.values(loadout).filter((id):id is string=>typeof id==="string"));
 for(const item of inventory) if(ids.has(item.id)){attack=addBigValues(attack,item.attackBonus);health=addBigValues(health,item.healthBonus);}
 return {attack,health};
}
