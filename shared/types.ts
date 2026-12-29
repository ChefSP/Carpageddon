import type { EnemyType, VehicleType, BossType, Upgrades } from './data';
export type Mode = 'campaign'|'endless'|'bossrush'|'daily';
export interface Input { seq:number; sx:number; sz:number; boost:boolean; jump:boolean; fire:boolean; reload:boolean; bomb:boolean; horn:boolean; weapon:number; ax:number; ay:number; az:number; }
export const emptyInput = ():Input => ({seq:0,sx:0,sz:0,boost:false,jump:false,fire:false,reload:false,bomb:false,horn:false,weapon:0,ax:0,ay:1.2,az:20});
export interface Loadout { name:string; bike:number; color:number; upgrades:Upgrades; weapons:number[]; rebirth?:number; hat?:string; suit?:number; helm?:number; tone?:number; champ?:boolean; }
export interface Player {
  id:number; name:string; bike:number; color:number; x:number; y:number; z:number; vx:number; vy:number; vz:number;
  hp:number; maxHp:number; alive:boolean; revive:number; downT:number; inv:number; lives:number;
  weapon:number; weapons:number[]; mag:number[]; res:number[]; reloadT:number; fireT:number; spin:number;
  boost:number; boostMax:number; boosting:boolean; dashT:number; dashX:number; dashZ:number; dashHeld:boolean; ram:number[]; bombs:number; bombT:number; hornT:number; aimx:number; aimy:number; aimz:number; firing:boolean;
  score:number; kills:number; vkills:number; combo:number; comboT:number; bestCombo:number; scales:number; gold:number;
  quad:number; shield:number; frenzy:number; slow:number;
  perks:string[]; offer:string[]; up:Upgrades; god?:boolean; hammer:number; hammerT:number; honks:number; honkT:number; strong:number; hat:string; suit:number; helm:number; tone:number; champ:boolean; slippy:boolean; petT?:number;
}
export interface Enemy { id:number; type:EnemyType; x:number; y:number; z:number; vx:number; vy:number; vz:number; hp:number; maxHp:number; t:number; cd:number; state:number; tx:number; tz:number; veh:number; flash:number; }
export interface Vehicle { id:number; type:VehicleType; x:number; z:number; tx:number; tz:number; hp:number; maxHp:number; t:number; cd:number; cargo:number; pool:EnemyType[]; leaving:boolean; flash:number; open:number; }
export interface Boss { id:number; type:BossType; x:number; y:number; z:number; vx:number; vy:number; vz:number; hp:number; maxHp:number; phase:number; t:number; cd:number; step:number; act:string; actT:number; intro:number; tx:number; tz:number; flash:number; dying:number; }
export interface Bullet { id:number; kind:string; x:number; y:number; z:number; vx:number; vy:number; vz:number; life:number; owner:number; dmg:number; splash:number; pierce:number; hit:number[]; grav:number; color:number; }
export interface Pickup { id:number; kind:string; x:number; z:number; t:number; }
export interface Obstacle { id:number; kind:string; x:number; z:number; r:number; h:number; hp:number; vz:number; hitBy:number[]; }
export interface Hazard { id:number; kind:'circle'|'ring'|'beam'; x:number; z:number; r:number; t:number; warn:number; dur:number; dmg:number; vx:number; hitBy:number[]; }
export interface Ev { k:string; x?:number; y?:number; z?:number; a?:number; b?:number; c?:number; s?:string; p?:number; }
export interface Trail { id:number; x:number; z:number; t:number; cd:number; owner:number; }
export interface State {
  rebirth:number; curses:string[];
  t:number; mode:Mode; level:number; wave:number; waveNum:number; phase:'intro'|'wave'|'break'|'boss'|'clear'|'over'|'win'; phaseT:number;
  dist:number; speed:number; gas:number; totalKills:number; difficulty:number;
  players:Player[]; enemies:Enemy[]; vehicles:Vehicle[]; boss:Boss|null; bullets:Bullet[]; pickups:Pickup[]; obstacles:Obstacle[]; hazards:Hazard[]; trails:Trail[];
}
export interface RoomInfo { code:string; name:string; players:number; max:number; mode:Mode; level:number; started:boolean; }
export interface LobbyPlayer { id:number; name:string; color:number; ready:boolean; host:boolean; }
export interface Score { name:string; score:number; kills:number; wave:number; mode:Mode; players:number; date:string; rebirth?:number; }
export type C2S =
  | {t:'create'; loadout:Loadout; isPublic:boolean; mode:Mode; level:number}
  | {t:'join'; code:string; loadout:Loadout}
  | {t:'quick'; loadout:Loadout}
  | {t:'list'} | {t:'scores'} | {t:'ready'; ready:boolean} | {t:'start'} | {t:'leave'}
  | {t:'settings'; mode:Mode; level:number; curses?:string[]}
  | {t:'auth'; token:string} | {t:'emote'; id:number} | {t:'mark'; x:number; y:number; z:number}
  | {t:'rejoin'; code:string; key:string; loadout:Loadout}
  | {t:'input'; input:Input} | {t:'perk'; id:string} | {t:'ping'; at:number};
export type S2C =
  | {t:'joined'; code:string; you:number}
  | {t:'session'; code:string; key:string; restored:boolean}
  | {t:'lobby'; code:string; isPublic:boolean; mode:Mode; level:number; curses:string[]; players:LobbyPlayer[]}
  | {t:'rooms'; rooms:RoomInfo[]} | {t:'scores'; scores:Score[]}
  | {t:'closed'} | {t:'start'} | {t:'snap'; state:State; events:Ev[]; ack:number}
  | {t:'error'; msg:string} | {t:'pong'; at:number};
