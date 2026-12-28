// 画面の一覧。game.go('名前') で切り替える。
import { TitleScene } from './title.js';
import { HomeScene } from './home.js';
import { RumorScene } from './rumor.js';
import { InvestigateScene } from './investigate.js';
import { BattleScene } from './battleScene.js';
import { ResultScene } from './result.js';
import { FormationScene } from './formation.js';
import { SettingsScene } from './settings.js';
import { TownScene } from './town.js';
import { Town3DScene } from './town3d.js';
import { InteriorScene } from './interior.js';
import { TrainingScene } from './training.js';
import { ZukanScene } from './zukan.js';
import { StoryScene } from './story.js';
import { MapScene } from './map.js';
import { HowtoScene } from './howto.js';
import { AwayScene } from './away.js';
import { ProduceScene } from './produce.js';
import { CarScene } from './car.js';

export const SCENES = {
  title: TitleScene,
  home: HomeScene,
  rumor: RumorScene,
  investigate: InvestigateScene,
  battle: BattleScene,
  result: ResultScene,
  formation: FormationScene,
  settings: SettingsScene,
  town: TownScene,
  town3d: Town3DScene,
  interior: InteriorScene,
  training: TrainingScene,
  zukan: ZukanScene,
  story: StoryScene,
  map: MapScene,
  howto: HowtoScene,
  away: AwayScene,
  produce: ProduceScene,
  car: CarScene,
};
