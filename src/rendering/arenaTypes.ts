import type { ClassId } from "../content/classes/catalog";

export interface ArenaSummonView {
  instanceId: string;
  classId: ClassId;
  count: string;
  healthRatio: number;
  aggroPriority: number;
}

export interface ArenaViewState {
  heroClassId: ClassId;
  heroHealthRatio: number;
  enemyHealthRatio: number;
  enemyName: string;
  enemyLevel: number;
  attackCount: string;
  summons: ArenaSummonView[];
}
