// v5.0 미니게임 19개 미션 클래스 레지스트리
import { RescueMud, RescueLostBaby, RescueFire, RescueHospital, RescueTow } from './rescue.js';
import { BuildDig, BuildDump, BuildCraneHouse, BuildCraneBridge, BuildDecor } from './build.js';
import { VersusSpeed, VersusPush, VersusHeight, VersusFlight } from './versus.js';
import { ExploreFootprints, ExploreFossil, ExploreBones, ExploreDiet, ExploreObserve } from './explore.js';

export const MISSION_CLASSES = {
  'A-1': RescueMud,
  'A-2': RescueLostBaby,
  'A-3': RescueFire,
  'A-4': RescueHospital,
  'A-5': RescueTow,
  'B-1': BuildDig,
  'B-2': BuildDump,
  'B-3': BuildCraneHouse,
  'B-4': BuildCraneBridge,
  'B-5': BuildDecor,
  'C-1': VersusSpeed,
  'C-2': VersusPush,
  'C-3': VersusHeight,
  'C-4': VersusFlight,
  'D-1': ExploreFootprints,
  'D-2': ExploreFossil,
  'D-3': ExploreBones,
  'D-4': ExploreDiet,
  'D-5': ExploreObserve,
};
