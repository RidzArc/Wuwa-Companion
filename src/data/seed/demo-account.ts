import type {
  ResonatorInstance,
  WeaponInstance,
  EchoInstance,
  BuildPreset,
  TeamComposition,
  UpgradeGoal,
  ActivityLog,
  UserProfile,
} from "@/domain/types";

export const DEMO_PROFILE: UserProfile = {
  id: "me",
  nickname: "Rover",
  roverGender: "female",
  uid: "",
  worldLevel: 8,
  unionLevel: 70,
  createdAt: Date.now(),
};

export const DEMO_RESONATORS: ResonatorInstance[] = [];
export const DEMO_WEAPONS: WeaponInstance[] = [];
export const DEMO_ECHOES: EchoInstance[] = [];
export const DEMO_BUILDS: BuildPreset[] = [];
export const DEMO_TEAMS: TeamComposition[] = [];
export const DEMO_GOALS: UpgradeGoal[] = [];
export const DEMO_ACTIVITIES: ActivityLog[] = [];
